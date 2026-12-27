import React, { useMemo, useState } from 'react';
import { Tag } from 'lucide-react';
import { updateBreakdownItemsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  BREAKDOWN_CATEGORIES,
  breakdownCategoryTint,
  breakdownItemKey,
  tagBreakdownItem,
} from '../../domain/script';
import type { BreakdownCategory, BreakdownSourceRange } from '../../domain/script';
import { useLanguage } from '../../i18n/LanguageContext';
import { breakdownCategoryDisplay } from './displayLabels';

interface BreakdownTagControlProps {
  /** Script line ids the selection covers — the element's source in the script. */
  lineIds: string[];
  /**
   * The same selection as one range per line, so the tag marks the words the
   * user highlighted rather than every line they touch.
   */
  ranges?: BreakdownSourceRange[];
  /** Text the user highlighted, offered as the element's name. */
  selectedText?: string;
  isLight: boolean;
}

/**
 * "Tag selection as element" — the control that finally lets a breakdown be
 * built from the script (plan §9). It sits in the script selection bar next to
 * *Make Shot* because tagging and lining are the same gesture on the same
 * highlight: one says "a camera covers this", the other "this scene needs that".
 *
 * Tagging the same element twice merges (`tagBreakdownItem`), so this can be
 * naive about whether the user has tagged it before — it only has to say so.
 */
export const BreakdownTagControl: React.FC<BreakdownTagControlProps> = ({
  lineIds,
  ranges,
  selectedText,
  isLight: _isLight,
}) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const [category, setCategory] = useState<BreakdownCategory>('prop');
  const [name, setName] = useState('');

  const items = useMemo(() => project.breakdownItems ?? [], [project.breakdownItems]);

  // The highlighted words are usually the element's name ("a chipped ASHTRAY"),
  // so offer them rather than making the user retype what they just selected.
  const suggestion = (selectedText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const effectiveName = (name || suggestion).trim();

  const existing = effectiveName
    ? items.find((item) => breakdownItemKey(item) === breakdownItemKey({ category, name: effectiveName }))
    : undefined;

  const tag = () => {
    if (!effectiveName) return;
    runCommand(updateBreakdownItemsCommand, {
      update: (current) => tagBreakdownItem(current, {
        category,
        name: effectiveName,
        scriptLineIds: lineIds,
        ...(ranges && ranges.length > 0 ? { scriptRanges: ranges } : {}),
      }),
      description: `Tag ${effectiveName}`,
    }, { domain: 'script' });
    setName('');
  };

  const field = `rounded-lg border px-2 py-1.5 text-[11px] ${
    'bg-surface border-line-strong'
  }`;

  return (
    <>
      <select
        value={category}
        onMouseDown={(event) => event.stopPropagation()}
        onChange={(event) => setCategory(event.target.value as BreakdownCategory)}
        aria-label={t('script.whichDepartmentThisElementBelongsTo')} title={t('script.whichDepartmentThisElementBelongsTo')}
        className={field}
        style={{ borderLeft: `3px solid ${breakdownCategoryTint(category)}` }}
      >
        {BREAKDOWN_CATEGORIES.map((entry) => (
          <option key={entry.value} value={entry.value}>
            {breakdownCategoryDisplay(t, entry.value)}
          </option>
        ))}
      </select>
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            tag();
          }
        }}
        placeholder={suggestion ? t('script.elementNameSuggestion', { suggestion }) : t('script.elementName')}
        aria-label={t('script.leaveBlankToUseTheHighlightedWords')} title={t('script.leaveBlankToUseTheHighlightedWords')}
        className={`flex-1 min-w-[9rem] ${field}`}
      />
      <button
        onMouseDown={(event) => event.preventDefault()}
        onClick={tag}
        disabled={!effectiveName}
        title={
          existing
            ? t('script.addThisSceneToNameWhichIs', { name: existing.name })
            : t('script.addTheHighlightedTextToTheScene')
        }
        className={`px-3 py-1.5 rounded-lg text-white text-[11px] font-semibold flex items-center gap-1 ${
          effectiveName ? 'bg-amber-600 hover:bg-amber-500' : 'bg-slate-500 opacity-40 cursor-not-allowed'
        }`}
      >
        <Tag className="w-3.5 h-3.5" /> {existing ? t('script.addToElement') : t('script.tagElement')}
      </button>
    </>
  );
};
