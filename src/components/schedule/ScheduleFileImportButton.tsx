import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { createId } from '../../domain/ids';
import { importScheduleCommand } from '../../domain/commands';
import { materializeScheduleImport } from '../../domain/scheduling/scheduleCsvImport';
import { planScheduleRowsImport, type ScheduleFileImportPlan } from '../../domain/scheduling/scheduleFileImport';
import { readScheduleFile } from '../../utils/scheduleFileRead';

/**
 * 导入文件 for the schedule and the call sheet (Jamie, 2026-12-30):
 * Excel (.xlsx/.xls/.csv) or Word (.docx), recognised by header words
 * （场次/场景/地点/日夜/页数/演员/日期/通告时间…), previewed in full
 * before anything is written, and refused out loud — never silently —
 * when nothing can be recognised.
 */
export function ScheduleFileImportButton({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { confirm, notice } = useDialogs();
  const inputRef = useRef<HTMLInputElement>(null);

  const preview = (fileName: string, plan: ScheduleFileImportPlan): string => {
    const entries = plan.days.reduce((sum, day) => sum + day.entries.length, 0);
    const lines = [
      t('cn.import.previewSummary', { file: fileName, days: plan.days.length, entries }),
    ];
    if (plan.recognizedFields.length) {
      lines.push(t('cn.import.recognized', {
        fields: plan.recognizedFields
          .map((field) => t(`cn.import.field.${field}` as I18nKey)).join('、'),
      }));
    }
    for (const day of plan.days.slice(0, 6)) {
      const head = [day.name, day.date, day.crewCall ? `${t('cn.import.field.call')} ${day.crewCall}` : undefined,
        day.plannedWrap ? `${t('cn.import.field.wrap')} ${day.plannedWrap}` : undefined]
        .filter(Boolean).join(' · ');
      lines.push(head);
      for (const entry of day.entries.slice(0, 8)) {
        lines.push(`  ${entry.kind === 'scene' ? `${t('cn.import.field.scene')} ${entry.sceneNumber}` : entry.label}`);
      }
      if (day.entries.length > 8) lines.push(`  … +${day.entries.length - 8}`);
    }
    if (plan.days.length > 6) lines.push(`… +${plan.days.length - 6}`);
    if (plan.unmatchedScenes.length) {
      lines.push(t('cn.import.unmatched', {
        scenes: plan.unmatchedScenes.slice(0, 20).join('、'),
      }));
    }
    if (plan.skippedRows > 0) lines.push(t('cn.import.skipped', { count: plan.skippedRows }));
    return lines.join('\n');
  };

  const importFile = async (file: File) => {
    let plan: ScheduleFileImportPlan;
    try {
      const content = await readScheduleFile(file);
      plan = planScheduleRowsImport(content.rows, project.scriptScenes ?? [], content.paragraphs);
    } catch (error) {
      await notice({
        title: t('cn.import.title'),
        message: t('cn.import.failed', {
          file: file.name,
          reason: error instanceof Error ? error.message : String(error),
        }),
      });
      return;
    }
    const ok = await confirm({
      title: t('cn.import.title'),
      message: preview(file.name, plan),
      confirmLabel: t('script.import'),
    });
    if (!ok) return;
    runCommand(importScheduleCommand,
      { ...materializeScheduleImport(plan, createId), source: file.name },
      { domain: 'schedule' });
  };

  return (
    <>
      <button type="button" data-schedule-file-import
        onClick={() => inputRef.current?.click()}
        title={t('cn.import.hint')}
        className={`h-8 px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors text-ink-soft hover:bg-surface-hover ${className}`}>
        <Upload className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{t('cn.import.file')}</span>
      </button>
      <input ref={inputRef} type="file"
        accept=".xlsx,.xls,.csv,.tsv,.txt,.docx"
        aria-label={t('cn.import.file')}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importFile(file);
        }} />
    </>
  );
}
