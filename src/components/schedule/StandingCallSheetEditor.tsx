import React from 'react';
import { Radio } from 'lucide-react';
import { patchStandingCallSheetCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { StandingCallSheet, StandingCallSheetField } from '../../domain/reports';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

interface StandingCallSheetEditorProps {
  fieldClass: string;
}

const FIELDS: Array<{
  key: StandingCallSheetField;
  labelKey: I18nKey;
  placeholderKey: I18nKey;
  rows?: number;
}> = [
  {
    key: 'walkieChannels',
    labelKey: 'callsheet.walkieChannels',
    placeholderKey: 'schedule.ch1ProductionCh2CameraCh',
    rows: 2,
  },
  { key: 'unitBase', labelKey: 'callsheet.unitBase', placeholderKey: 'schedule.whereTheTrucksAndCateringSit', rows: 2 },
  { key: 'parking', labelKey: 'callsheet.parkingAccess', placeholderKey: 'schedule.standingParkingAndAccessNotes', rows: 2 },
  { key: 'nearestHospital', labelKey: 'callsheet.nearestHospital', placeholderKey: 'schedule.facilityAddressPhone', rows: 2 },
  { key: 'safetyNotes', labelKey: 'callsheet.safetyBulletin', placeholderKey: 'schedule.standingPolicyPPEMedic', rows: 2 },
  { key: 'generalNotes', labelKey: 'callsheet.generalNotes', placeholderKey: 'schedule.departmentNotesThatApplyAllShoot', rows: 3 },
];

/**
 * The production's standing call-sheet content.
 *
 * Every shooting day inherits these live rather than receiving a copy. That is
 * the whole reason this exists: copying yesterday's values onto today means
 * fifteen days each hold their own walkie plan, and changing channel 3 means
 * finding fifteen records — the ones nobody remembers are then wrong silently.
 * Here, changing a value changes every sheet that has not overridden it.
 */
export const StandingCallSheetEditor: React.FC<StandingCallSheetEditorProps> = ({ fieldClass }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const standing = project.standingCallSheet ?? {};

  const patch = (updates: Partial<StandingCallSheet>) =>
    runCommand(patchStandingCallSheetCommand, { updates }, { domain: 'schedule' });

  return (
    <div className="space-y-2">
      <div>
        <div className="text-[10px] font-black uppercase tracking-[0.16em] text-cyan-700 dark:text-cyan-400 flex items-center gap-1.5">
          <Radio className="w-3 h-3" /> {t('callsheet.standingContent')}
        </div>
        <p className="text-[10px] text-slate-500 mt-0.5">
          {t('schedule.everyShootingDayInheritsTheseADay')}
        </p>
      </div>
      {FIELDS.map((field) => (
        <label key={field.key} className="text-[10px] font-bold uppercase text-slate-500 block">
          {t(field.labelKey)}
          <textarea
            rows={field.rows ?? 2}
            value={standing[field.key] ?? ''}
            onChange={(event) => patch({ [field.key]: event.target.value || undefined })}
            placeholder={t(field.placeholderKey)}
            className={`${fieldClass} mt-1 resize-none`}
          />
        </label>
      ))}
    </div>
  );
};
