import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Example-fill module names returned by the domain, localised for display only. */
const FILLED_LABEL_KEYS: Record<string, I18nKey> = {
  'crew & cast': 'shell.filled.crewCast',
  'script schedule metadata': 'shell.filled.scriptScheduleMeta',
  'cast assignments': 'shell.filled.castAssignments',
  'template cast links': 'shell.filled.templateCastLinks',
  'script breakdown elements': 'shell.filled.scriptBreakdown',
  'stunt & background elements': 'shell.filled.stuntBackground',
  'location scouting': 'shell.filled.locationScouting',
  'storyboard sketches': 'shell.filled.storyboardSketches',
  'day out of days': 'shell.filled.dayOutOfDays',
  'performer time report': 'shell.filled.performerTimeReport',
  'production report notes': 'shell.filled.productionReportNotes',
  'standing call-sheet content': 'shell.filled.callSheetContent',
  'coverage matrix': 'shell.filled.coverageMatrix',
  'power plan': 'shell.filled.powerPlan',
  'technical connections': 'shell.filled.technicalConnections',
  'shooting days & call sheets': 'shell.filled.shootDaysCallSheets',
  'production calendar': 'shell.filled.productionCalendar',
  locations: 'shell.filled.locations',
  'run of show': 'shell.filled.runOfShow',
  'task board': 'shell.filled.taskBoard',
  'mood board': 'shell.filled.moodBoard',
  logistics: 'shell.filled.logistics',
  rigging: 'shell.filled.rigging',
};

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  /** One or two sentences: what this page is for. */
  children?: React.ReactNode;
  /** The one thing to do next. */
  action?: { label: string; onClick: () => void; icon?: React.ReactNode };
  /** Offer "Fill with example data" (fills only empty modules). Default true. */
  offerExamples?: boolean;
  className?: string;
}

/**
 * What an empty module shows: what it is for, the next step, and a way to see
 * it working with the example production. An empty page that only says
 * "nothing here" teaches nothing.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  children,
  action,
  offerExamples = true,
  className = '',
}) => {
  const { loadExampleProductionData } = useFloorPlan();
  const { t } = useLanguage();
  const [message, setMessage] = useState<string | null>(null);

  const fill = () => {
    const filled = loadExampleProductionData();
    setMessage(filled.length === 0 ? t('shell.empty.nothingChanged') : t('shell.empty.addedExample', { modules: filled.map((label) => FILLED_LABEL_KEYS[label] ? t(FILLED_LABEL_KEYS[label]) : label).join(', ') }));
  };

  return (
    <div className={`studio-empty rounded-2xl border border-line bg-surface-sunken p-6 text-center flex flex-col items-center gap-3 ${className}`}>
      <div className="size-12 rounded-2xl bg-accent-soft text-accent-ink grid place-items-center">{icon}</div>
      <h3 className="text-lg tracking-tight font-semibold text-ink">{title}</h3>
      {children && <p className="text-sm text-ink-muted max-w-md leading-relaxed">{children}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-1.5"
          >
            {action.icon}
            {action.label}
          </button>
        )}
        {offerExamples && (
          <button
            type="button"
            onClick={fill}
            title={t('shell.empty.fillExamplesTitle')}
            className="px-3 py-1.5 rounded-lg border border-line-strong text-ink-soft hover:bg-surface-hover text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> {t('shell.empty.fillExamples')}
          </button>
        )}
      </div>
      {message && <p role="status" className="text-[11px] text-emerald-600 dark:text-emerald-400">{message}</p>}
    </div>
  );
};
