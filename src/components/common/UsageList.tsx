import React, { useMemo } from 'react';
import type { UsageEntry } from '../../domain/usage';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
/** Domain usage section names, localised for display only (grouping keys stay English). */
const SECTION_KEYS: Record<string, I18nKey> = {
  Budget: 'shell.usage.section.budget', Calendar: 'shell.usage.section.calendar',
  'Call sheets': 'shell.usage.section.callSheets', 'Call times': 'shell.usage.section.callTimes',
  Cast: 'shell.usage.section.cast', Locations: 'shell.usage.section.locations',
  'Master plan': 'shell.usage.section.masterPlan', Scenes: 'shell.usage.section.scenes',
  Schedule: 'shell.usage.section.schedule', Script: 'shell.usage.section.script',
  Shots: 'shell.usage.section.shots', Storyboard: 'shell.usage.section.storyboard',
  Takes: 'shell.usage.section.takes', Tasks: 'shell.usage.section.tasks',
};

/**
 * Domain usage label/detail templates, rebuilt for display. Anchored patterns
 * capture only the variable part (a user-entered name/day/title passes through
 * verbatim); anything unmatched falls back to the original English string.
 */
const LABEL_PATTERNS: Array<[RegExp, I18nKey, string[]]> = [
  [/^Plays (.+)$/, 'shell.usage.plays', ['name']],
  [/^Played by (.+)$/, 'shell.usage.playedBy', ['name']],
  [/^Needed on (.+)$/, 'shell.usage.neededOn', ['day']],
  [/^Called on (.+)$/, 'shell.usage.calledOn', ['day']],
  [/^Picked up on (.+)$/, 'shell.usage.pickedUpOn', ['day']],
  [/^Site contact at (.+)$/, 'shell.usage.siteContactAt', ['name']],
  [/^Assigned: (.+)$/, 'shell.usage.assigned', ['title']],
  [/^Spend: (.+)$/, 'shell.usage.spend', ['label']],
  [/^Master plan: (.+)$/, 'shell.usage.masterPlan', ['name']],
  [/^Scene (.+?): (.+)$/, 'shell.usage.scene', ['number', 'heading']],
  [/^Scene (.+?) — (.+)$/, 'shell.usage.sceneSetup', ['number', 'name']],
  [/^Shot on (.+)$/, 'shell.usage.shotOn', ['day']],
  [/^Mapped on (.+)$/, 'shell.usage.mappedOn', ['day']],
  [/^Linked: (.+)$/, 'shell.usage.linked', ['title']],
  [/^Shot (.+?): (.+)$/, 'shell.usage.shot', ['number', 'name']],
  [/^Scheduled on (.+)$/, 'shell.usage.scheduledOn', ['day']],
  [/^Setup block: (.+)$/, 'shell.usage.setupBlock', ['name']],
  [/^Covers scene (.+?): (.+)$/, 'shell.usage.coversScene', ['number', 'heading']],
  [/^Take (.+)$/, 'shell.usage.take', ['number']],
  [/^Lined: (.+)$/, 'shell.usage.lined', ['label']],
  [/^AV row (.+)$/, 'shell.usage.avRow', ['number']],
  [/^Script line (.+)$/, 'shell.usage.scriptLine', ['number']],
  [/^In scene (.+?): (.+)$/, 'shell.usage.inScene', ['number', 'heading']],
  [/^Blocked in (.+)$/, 'shell.usage.blockedIn', ['name']],
  [/^Listed in (.+)$/, 'shell.usage.listedIn', ['name']],
  [/^Cast #(.+)$/, 'shell.usage.castNumber', ['number']],
];
const LABEL_FIXED: Record<string, I18nKey> = {
  'In schedule block': 'shell.usage.inScheduleBlock',
  'Unscheduled block': 'shell.usage.unscheduledBlock',
  'Has storyboard art': 'shell.usage.hasStoryboard',
};

type Translate = ReturnType<typeof useLanguage>['t'];
const localiseUsageText = (t: Translate, lang: string, text: string): string => {
  if (lang !== 'zh') return text;
  const fixed = LABEL_FIXED[text];
  if (fixed) return t(fixed);
  for (const [pattern, key, names] of LABEL_PATTERNS) {
    const m = text.match(pattern);
    if (m) return t(key, Object.fromEntries(names.map((name, i) => [name, m[i + 1]])));
  }
  return text;
};


export interface UsageListProps {
  /** Usages for one entity, as returned by `usagesFor`. */
  entries: UsageEntry[];
  /** Optional selection callback; without it entries render as plain text. */
  onSelect?: (entry: UsageEntry) => void;
  /** Shown when there are no usages. */
  emptyText?: string;
  /** Light/dark styling switch, following panel conventions. */
  isLight?: boolean;
}

/**
 * Presentational "where is this used?" list.
 *
 * Groups entries by section with per-section counts plus a total. The only
 * side effect allowed is the optional `onSelect` callback — this component
 * never navigates, edits state or reads context itself.
 */
export const UsageList: React.FC<UsageListProps> = ({
  entries,
  onSelect,
  emptyText,
  isLight: _isLight = false,
}) => {
  const { t, lang } = useLanguage();
  const groups = useMemo(() => {
    const map = new Map<string, UsageEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.section) ?? [];
      list.push(entry);
      map.set(entry.section, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [entries]);

  const muted = 'text-ink-muted';

  if (entries.length === 0) {
    return <p className={`text-[11px] italic ${muted}`}>{emptyText ?? t('shell.usage.empty')}</p>;
  }

  return (
    <div className="space-y-1.5">
      <p className={`text-[10px] font-semibold ${muted}`}>
        {t(entries.length === 1 ? 'shell.usage.usedOne' : 'shell.usage.usedMany', { count: entries.length })}
        {groups.length > 1 ? t('shell.usage.acrossAreas', { count: groups.length }) : ''}
      </p>
      {groups.map(([section, items]) => (
        <div key={section} className="space-y-0.5">
          <p className={`text-[10px] font-black uppercase tracking-wider ${muted}`}>
            {SECTION_KEYS[section] ? t(SECTION_KEYS[section]) : section} · {items.length}
          </p>
          <ul className="space-y-0.5">
            {items.map((entry, itemIndex) => {
              const text = entry.detail ? `${localiseUsageText(t, lang, entry.label)} — ${localiseUsageText(t, lang, entry.detail)}` : localiseUsageText(t, lang, entry.label);
              const key = `${section}-${itemIndex}-${entry.label}`;
              return (
                <li
                  key={key}
                  className={`text-[11px] rounded-md px-2 py-1 ${
                    'bg-surface-muted text-ink-soft'
                  }`}
                >
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(entry)}
                      className="w-full text-left hover:underline"
                    >
                      {text}
                    </button>
                  ) : (
                    text
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
};
