import React, { useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, CalendarClock, FolderInput, Trash2 } from 'lucide-react';
import type { Project } from '../../types';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { useLanguage } from '../../i18n/LanguageContext';
import type { LibraryEntryMeta } from '../../domain/library/organise';
import type { ProjectSummary } from '../../domain/storage/types';
import { todayIso } from '../../domain/scheduling';
import { deriveOverview } from '../../domain/workspace/overview';
import { cloneProject, readProject } from '../../utils/projectLibrary';
import {
  deleteFromTrash, listDailyBackups, listTrash, TRASH_KEPT_DAYS,
  type DailyBackup, type VaultRecord,
} from '../../utils/projectVault';

/** How many of the production's stages are finished. */
export const LibraryCardProgress: React.FC<{ entry: ProjectSummary; project: Project | null }> = ({ entry, project }) => {
  const { t } = useLanguage();
  const progress = useMemo(() => {
    const source = project ?? readProject(entry.id);
    if (!source) return null;
    const { stages } = deriveOverview(source, todayIso());
    return { done: stages.filter((stage) => stage.status === 'done').length, total: stages.length };
  }, [entry.id, project]);
  if (!progress) return null;
  return (
    <div className="flex items-center gap-2 text-[11px] text-ink-muted">
      <progress className="h-1.5 w-32 accent-emerald-600" max={progress.total} value={progress.done} aria-label={t('lib.progressOf', { title: entry.title })} />
      {t('lib.stages', { done: progress.done, total: progress.total })}
    </div>
  );
};

export const LibraryCardFiling: React.FC<{
  entry: ProjectSummary;
  workspace: string;
  workspaces: string[];
  archived: boolean;
  className: string;
  onChange: (patch: LibraryEntryMeta) => void;
}> = ({ entry, workspace, workspaces, archived, className, onChange }) => {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== workspace) onChange({ workspace: draft.trim() });
    setDraft(null);
  };
  return (
    <>
      {draft === null ? (
        <button type="button" onClick={() => setDraft(workspace)} title={t('lib.moveWorkspace')} aria-label={t('lib.moveToWorkspace')} className={className}>
          <FolderInput className="w-3 h-3" />
        </button>
      ) : (
        <>
          <input
            autoFocus
            list={`workspaces-${entry.id}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit();
              if (event.key === 'Escape') setDraft(null);
            }}
            placeholder={t('lib.workspaceCompany')}
            aria-label={t('lib.workspaceFor', { title: entry.title })}
            className="w-44 rounded-lg border border-line-strong bg-field px-2 py-1 text-xs"
          />
          <datalist id={`workspaces-${entry.id}`}>{workspaces.map((name) => <option key={name} value={name} />)}</datalist>
        </>
      )}
      <button type="button" onClick={() => onChange({ archived: !archived })} title={archived ? t('lib.unarchive') : t('lib.archive')} aria-label={archived ? t('lib.unarchive') : t('lib.archive')} className={className}>
        {archived ? <ArchiveRestore className="w-3 h-3" /> : <Archive className="w-3 h-3" />}
      </button>
    </>
  );
};

export const DailyBackupsButton: React.FC<{ projectId: string; title: string; className: string }> = ({ projectId, title, className }) => {
  const { t } = useLanguage();
  const { loadProjectFromJson } = useFloorPlan();
  const { notice } = useDialogs();
  /** Null while the list is closed. */
  const [backups, setBackups] = useState<DailyBackup[] | null>(null);
  const toggle = async () => {
    if (backups) setBackups(null);
    else setBackups(await listDailyBackups(projectId).catch(() => []));
  };
  const restore = async (backup: DailyBackup) => {
    setBackups(null);
    const result = loadProjectFromJson(cloneProject(backup.project, t('shell.dash.backupTitle', { title: backup.project.title, day: backup.day })));
    if (!result.ok) await notice({ title: t('lib.restoreFailed'), message: result.message });
  };
  return (
    <div className="relative">
      <button type="button" onClick={() => void toggle()} aria-expanded={!!backups} title={t('lib.dailyBackups')} aria-label={t('lib.dailyBackups')} className={className}>
        <CalendarClock className="w-3 h-3" />
      </button>
      {backups && (
        <div role="dialog" aria-label={t('lib.dailyBackupsOf', { title })} className="absolute right-0 top-full z-50 mt-1 w-64 space-y-1 rounded-xl border border-line bg-surface p-2 text-xs shadow-2xl">
          <p className="text-[11px] text-ink-muted">{t('lib.dailyDesc')}</p>
          {backups.length === 0 && <p>{t('lib.noBackup')}</p>}
          <ul className="max-h-56 overflow-y-auto">
            {backups.map((backup) => (
              <li key={backup.day}>
                <button type="button" onClick={() => void restore(backup)} className="w-full rounded px-2 py-1.5 text-left font-semibold hover:bg-surface-hover">
                  {t('lib.restoreDay', { day: backup.day })}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setBackups(null)} className={className}>{t('common.close')}</button>
        </div>
      )}
    </div>
  );
};

export const RecentlyDeleted: React.FC<{ className: string; refreshKey: number }> = ({ className, refreshKey }) => {
  const { t } = useLanguage();
  const { loadProjectFromJson } = useFloorPlan();
  const { confirm, notice } = useDialogs();
  const [records, setRecords] = useState<VaultRecord[]>([]);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    listTrash().then((found) => { if (current) setRecords(found); }).catch(() => undefined);
    return () => { current = false; };
  }, [refreshKey, version]);

  if (!records.length) return null;
  const restore = async (record: VaultRecord) => {
    const result = loadProjectFromJson(record.project);
    if (!result.ok) {
      await notice({ title: t('lib.restoreFailed'), message: result.message });
      return;
    }
    await deleteFromTrash(record.project.id);
  };
  const purge = async (record: VaultRecord) => {
    if (!await confirm({ title: t('lib.deletePermanentlyQ'), message: t('lib.deletePermanentlyMessage', { title: record.project.title }), confirmLabel: t('lib.deletePermanently'), danger: true })) return;
    await deleteFromTrash(record.project.id);
    setVersion((current) => current + 1);
  };
  return (
    <details className="mt-4 rounded-xl border border-line bg-surface p-3 text-xs">
      <summary className="cursor-pointer font-semibold">{t('lib.recentlyDeleted', { count: records.length, days: TRASH_KEPT_DAYS })}</summary>
      <ul className="mt-2 space-y-1.5">
        {records.map((record) => (
          <li key={record.project.id} className="flex flex-wrap items-center gap-2">
            <span className="flex-1 min-w-0 truncate">{record.project.title} <span className="text-ink-muted">{t('lib.deletedAt', { date: new Date(record.savedAt).toLocaleDateString() })}</span></span>
            <button type="button" onClick={() => void restore(record)} className={className}><ArchiveRestore className="w-3 h-3" /> {t('common.restore')}</button>
            <button type="button" onClick={() => void purge(record)} aria-label={t('lib.deleteNamedPermanently', { title: record.project.title })} className={`${className} text-rose-500`}><Trash2 className="w-3 h-3" /></button>
          </li>
        ))}
      </ul>
    </details>
  );
};
