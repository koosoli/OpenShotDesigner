import React, { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { addScheduleBlockCommand } from '../../domain/commands/schedule';
import { interviewScheduleBlock, interviewSlotLabel } from '../../domain/client/interviews';
import type { Interview } from '../../domain/client/types';
import { requestScheduleView } from '../../utils/uiPrefs';
import { fieldClass, primaryButton, toolButton } from './fields';
import { useLanguage } from '../../i18n/LanguageContext';

/** Book this interview on a shooting day as a strip, which the call sheet prints. */
export const SlotForm: React.FC<{ interview: Interview }> = ({ interview }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { setActiveRightTab } = useWorkspaceUI();
  const days = project.productionDays ?? [];
  const [dayId, setDayId] = useState('');
  const [minutes, setMinutes] = useState('45');
  const day = days.find((candidate) => candidate.id === dayId) ?? days[0];
  const label = interviewSlotLabel(interview);
  const slots = new Set((project.scheduleBlocks ?? []).filter((block) => block.kind === 'manual' && block.label === label).map((block) => block.id));
  const booked = days.filter((candidate) => candidate.scheduleBlockIds.some((id) => slots.has(id)));

  const openSchedule = (view: 'stripboard' | 'callsheets') => {
    requestScheduleView(view);
    setActiveRightTab('schedule');
  };

  if (!day) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        {t('interviews.noShootingDays')}
        <button type="button" className={toolButton} onClick={() => openSchedule('stripboard')}>{t('interviews.openSchedule')}</button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        runCommand(addScheduleBlockCommand, { block: interviewScheduleBlock(interview, Number(minutes)), dayId: day.id }, { domain: 'schedule' });
      }}
    >
      <label className="flex flex-col gap-1 text-xs text-ink-muted">
        {t('interviews.shootingDay')}
        <select className={fieldClass} value={day.id} onChange={(event) => setDayId(event.target.value)}>
          {days.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.date ? ` · ${candidate.date}` : ''}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-muted">
        {t('interviews.minutes')}
        <input type="number" min={5} step={5} className={`${fieldClass} w-24`} value={minutes} onChange={(event) => setMinutes(event.target.value)} />
      </label>
      <button type="submit" className={primaryButton}><CalendarPlus className="size-3.5" /> {t('interviews.addSlot')}</button>
      {booked.length > 0 && (
        <p role="status" className="flex w-full flex-wrap items-center gap-2 text-xs text-ink-muted">
          {t('interviews.onCallSheetFor', { days: booked.map((candidate) => candidate.name).join(', ') })}
          <button type="button" className="min-h-9 font-semibold text-accent-ink hover:underline" onClick={() => openSchedule('callsheets')}>{t('interviews.viewCallSheets')}</button>
        </p>
      )}
    </form>
  );
};
