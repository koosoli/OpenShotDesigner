import React, { useMemo, useState } from 'react';
import { Plus, Tag, Trash2 } from 'lucide-react';
import { removeBreakdownItemCommand, updateBreakdownItemsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import {
  BREAKDOWN_CATEGORIES,
  breakdownCategoryTint,
  groupBreakdownItems,
  scenesForBreakdownItem,
  tagBreakdownItem,
  updateBreakdownItem,
} from '../../domain/script';
import type { BreakdownCategory, BreakdownItem, ScriptScene } from '../../domain/script';
import type { ScriptLine } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { breakdownCategoryDisplay } from './displayLabels';

interface BreakdownElementsPanelProps {
  /** Script lines, so an element can say which scenes it was tagged in. */
  lines: ScriptLine[];
  /** Scenes derived from those lines. */
  scenes: ScriptScene[];
  isLight: boolean;
}

/**
 * The element manager: every tagged breakdown element grouped by department,
 * with the scenes it appears in resolved through the script lines it was tagged
 * from (rule 37 — the scene list is derived, never stored twice).
 *
 * Elements can also be added here without a script, because plenty of
 * productions know they need a picture vehicle before a page is written.
 */
export const BreakdownElementsPanel: React.FC<BreakdownElementsPanelProps> = ({
  lines,
  scenes,
  isLight: _isLight,
}) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { confirm } = useDialogs();
  const [newCategory, setNewCategory] = useState<BreakdownCategory>('prop');
  const [newName, setNewName] = useState('');

  const items = useMemo(() => project.breakdownItems ?? [], [project.breakdownItems]);
  const groups = useMemo(() => groupBreakdownItems(items), [items]);

  const sceneNumbersFor = (item: BreakdownItem) =>
    scenesForBreakdownItem(item, lines, scenes).map((scene) => scene.sceneNumber);

  const patch = (itemId: string, updates: Partial<Omit<BreakdownItem, 'id'>>) =>
    runCommand(updateBreakdownItemsCommand, { update: (current) => updateBreakdownItem(current, itemId, updates), description: 'Edit breakdown element' }, { domain: 'script' });

  // Deleting goes through the integrity helper rather than filtering the list,
  // so the scenes that cached this element's id lose it too instead of
  // printing a blank row on the breakdown sheet (see domain/integrity.ts).
  const remove = (item: BreakdownItem) => {
    void confirm({
      title: t('script.removeBreakdownElement'),
      message: t('script.removeNameFromTheBreakdown', { name: item.name }),
      confirmLabel: t('script.remove'),
      danger: true,
    }).then((confirmed) => {
      if (!confirmed) return;
      runCommand(removeBreakdownItemCommand, { itemId: item.id }, { domain: 'script' });
    });
  };

  const add = () => {
    const name = newName.trim();
    if (!name) return;
    runCommand(updateBreakdownItemsCommand, { update: (current) => tagBreakdownItem(current, { category: newCategory, name }), description: `Add ${name} to the breakdown` }, { domain: 'script' });
    setNewName('');
  };

  const card = 'border-line bg-surface shadow-sm';
  const muted = 'text-ink-muted';
  const field = `rounded-lg border px-2 py-1 text-[11px] ${
    'bg-field border-line-strong'
  }`;

  return (
    <div className="space-y-3">
      <div className={`border rounded-xl p-2.5 flex flex-wrap items-center gap-1.5 ${card}`}>
        <select
          value={newCategory}
          onChange={(event) => setNewCategory(event.target.value as BreakdownCategory)}
          className={field}
          style={{ borderLeft: `3px solid ${breakdownCategoryTint(newCategory)}` }}
        >
          {BREAKDOWN_CATEGORIES.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {breakdownCategoryDisplay(t, entry.value)}
            </option>
          ))}
        </select>
        <input
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add();
            }
          }}
          placeholder={t('script.addAnElementTheScriptDoesNot')}
          className={`flex-1 min-w-[12rem] ${field}`}
        />
        <button
          onClick={add}
          disabled={!newName.trim()}
          className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-semibold flex items-center gap-1 ${
            newName.trim() ? 'bg-amber-600 hover:bg-amber-500' : 'bg-slate-500 opacity-40 cursor-not-allowed'
          }`}
        >
          <Plus className="w-3 h-3" /> {t('script.add')}
        </button>
        <span className={`text-[10px] ${muted}`}>
          {t('script.countElements', { count: items.length })}
        </span>
      </div>

      {groups.length === 0 ? (
        <div className={`border border-dashed rounded-xl p-4 text-[11px] ${
          'border-line-strong text-ink-muted'
        }`}>
          <p className="flex items-center gap-1.5 font-semibold mb-1">
            <Tag className="w-3.5 h-3.5 text-warn" /> {t('script.nothingTaggedYet')}
          </p>
          <p>
            {t('script.highlightAPropVehicleOrEffectIn')} <strong>{t('script.tagElement')}</strong>
            {' '}{t('script.inTheSelectionBarTaggingTheSame')}
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.category} className={`border rounded-xl overflow-hidden ${card}`}>
            <header
              className={`px-2.5 py-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider ${
                'bg-surface-sunken text-ink-soft'
              }`}
              style={{ borderLeft: `4px solid ${group.tint}` }}
            >
              <span>{breakdownCategoryDisplay(t, group.category)}</span>
              <span className={muted}>{group.items.length}</span>
            </header>
            <ul>
              {group.items.map((item) => {
                const sceneNumbers = sceneNumbersFor(item);
                return (
                  <li
                    key={item.id}
                    className={`px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 border-t ${
                      'border-line'
                    }`}
                  >
                    <input
                      value={item.name}
                      onChange={(event) => patch(item.id, { name: event.target.value })}
                      aria-label={t('script.elementName')} title={t('script.elementName')}
                      className={`flex-1 min-w-[8rem] font-semibold ${field}`}
                    />
                    <select
                      value={item.category}
                      onChange={(event) => patch(item.id, { category: event.target.value as BreakdownCategory })}
                      aria-label={t('script.moveThisElementToAnotherDepartment')} title={t('script.moveThisElementToAnotherDepartment')}
                      className={field}
                    >
                      {BREAKDOWN_CATEGORIES.map((entry) => (
                        <option key={entry.value} value={entry.value}>
                          {breakdownCategoryDisplay(t, entry.value)}
                        </option>
                      ))}
                    </select>
                    <input
                      value={item.notes ?? ''}
                      onChange={(event) => patch(item.id, { notes: event.target.value })}
                      placeholder={t('script.notes')}
                      aria-label={t('script.notesForTheDepartment')} title={t('script.notesForTheDepartment')}
                      className={`flex-1 min-w-[8rem] ${field}`}
                    />
                    <span
                      className={`text-[10px] font-mono px-1.5 py-1 rounded ${
                        sceneNumbers.length > 0
                          ? 'bg-violet-500/10 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300'
                          : muted
                      }`}
                      title={
                        sceneNumbers.length > 0
                          ? t('script.taggedInScenesScenes', { scenes: sceneNumbers.join(', ') })
                          : t('script.notTaggedInTheScriptAddedBy')
                      }
                    >
                      {sceneNumbers.length > 0 ? t('script.scScenes', { scenes: sceneNumbers.join(', ') }) : t('script.noScene')}
                    </span>
                    <button
                      onClick={() => remove(item)}
                      title={t('script.removeThisElementFromTheBreakdown')}
                      className="p-1 rounded opacity-60 hover:opacity-100 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
};
