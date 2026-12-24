import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Camera,
  Clapperboard,
  Cloud,
  Coffee,
  Copy,
  Download,
  FileText,
  ArrowRight,
  Search,
  HardDrive,
  Heart,
  History,
  Layers,
  Pencil,
  Save,
  Server,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { APP_VERSION, SPONSOR_LINKS } from '../../config/version';
import { GOOGLE_DRIVE_CLIENT_ID_DEFAULT } from '../../config/cloud';
import { usePersistentUiState } from '../../utils/usePersistentUiState';
import { exportProjectPackageV2 } from '../../utils/projectPackageV2';
import {
  backupAgeText,
  backupIsStale,
  getLastBackupAt,
  recordBackup,
} from '../../utils/cloud/backupHistory';
import {
  downloadDrivePackage,
  isDriveConflict,
  isDriveUnauthorized,
  listDrivePackages,
  requestDriveAccessToken,
  revokeDriveAccessToken,
  uploadProjectToDrive,
  type DriveFileRef,
} from '../../utils/cloud/googleDrive';
import { saveCloudBase, readCloudBase } from '../../utils/cloud/cloudBases';
import { threeWayMerge, resolveMergeConflicts, type MergeConflict } from '../../domain/sync/threeWayMerge';
import { migrateProject } from '../../domain/migrations';
import { MergeConflictDialog } from './MergeConflictDialog';
import type { Project } from '../../types';
import type { ProjectType } from '../../domain/client/types';
import {
  cloudCopyFileName,
  planCloudSave,
  readCloudLink,
  writeCloudLink,
  type CloudProvider,
} from '../../utils/cloud/cloudLinks';
import {
  downloadWebdavPackage,
  isWebdavConflict,
  isWebdavUnauthorized,
  listWebdavPackages,
  uploadWebdavPackage,
  type WebdavConfig,
  type WebdavFile,
} from '../../utils/cloud/webdav';
import { listUnreadableProjects, readProject } from '../../utils/projectLibrary';
import { ProjectStarter } from './ProjectStarter';
import { buildExampleProject } from '../../utils/exampleProjects';
import { DailyBackupsButton, LibraryCardFiling, LibraryCardProgress, RecentlyDeleted } from './LibraryExtras';
import { ProjectImage } from '../common/ProjectImage';
import { groupLibrary, workspaceOf, type LibraryEntryMeta } from '../../domain/library/organise';
import { patchLibraryMeta, readLibraryMeta } from '../../utils/libraryMeta';
import { retainedProjects } from '../../utils/projectVault';
import '../../styles/library.css';
import { useDialogs } from '../dialog/DialogProvider';
import {
  applyAssetRemap,
  bindNativeProjectHandle,
  listRecentProjectFiles,
  openNativeProjectFile,
  parseProjectFileBytes,
  type ParsedProjectFile,
} from '../../utils/nativeProjectFile';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import { downloadBlob, safeFileName } from '../../utils/download';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { saveNativeProjectFile } from '../../utils/nativeProjectFile';
import {
  deleteOrphanedAssets,
  inspectAssetStorage,
  type AssetStorageInspection,
} from '../../utils/assetStorageInspection';

const triggerDownload = (blob: Blob, filename: string) => downloadBlob(blob, filename);

/** localStorage key for the optionally remembered WebDAV password. */
const NC_PASSWORD_KEY = 'openshotdesigner_ui_cloud.webdav.password';

/** Human host for "Connected to …" (never the full credential path). */
const hostOf = (baseUrl: string): string => {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
};

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
};

const formatUpdated = (iso: string): string => {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString();
};

/**
 * Project dashboard: start a new production, or pick up an older one. Shown on
 * first run and whenever the user opens "Projects" from the top bar.
 */
export const ProjectDashboard: React.FC = () => {
  const { project, projects, activeProjectId, createNewProject, openProjectById, duplicateProject, renameProject, deleteProjectById, loadProjectFromJson, restoreRevision, applyMergedProject } = useFloorPlan();
  const { isDashboardOpen, closeDashboard, theme, setActiveRightTab } = useWorkspaceUI();
  const { choose, notice } = useDialogs();

  const isLight = theme === 'light';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ProjectType | ''>('');
  const [newLogline, setNewLogline] = useState('');
  const [filter, setFilter] = useState('');
  const [libraryMeta, setLibraryMeta] = useState(readLibraryMeta);
  const [showArchived, setShowArchived] = useState(false);
  const [startWithSamples, setStartWithSamples] = useState(false);
  // Read on every render rather than memoised: it is a Map spread, and the
  // registry is filled by readProject as the library hydrates, so any memo key
  // would be a guess about when that finished.
  const unreadable = isDashboardOpen ? listUnreadableProjects() : [];
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  /** Project whose revisions list is open (null = closed). */
  const [revisionsProjectId, setRevisionsProjectId] = useState<string | null>(null);
  /** Revision id awaiting restore confirmation. */
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [storageOpen, setStorageOpen] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const [storageInspection, setStorageInspection] = useState<AssetStorageInspection | null>(null);
  const [storageBusy, setStorageBusy] = useState(false);
  const [confirmStorageCleanup, setConfirmStorageCleanup] = useState(false);
  // Google Drive backup: the Client ID is a per-viewer preference (local,
  // never project data); the access token lives in memory only and dies
  // with the tab. No project state, no context growth.
  const [driveClientId, setDriveClientId] = usePersistentUiState('cloud.drive.clientId', '');
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveConnecting, setDriveConnecting] = useState(false);
  /** Project id currently uploading, or 'connect' while signing in. */
  const [driveBusyId, setDriveBusyId] = useState<string | null>(null);
  // Projects in the Drive app folder, for opening; listed on request.
  const [driveFiles, setDriveFiles] = useState<DriveFileRef[]>([]);
  const [driveListBusy, setDriveListBusy] = useState(false);
  const [driveBusyFile, setDriveBusyFile] = useState<string | null>(null);
  // An open merge: the conflicts to decide, and how to continue once decided.
  const [pendingMerge, setPendingMerge] = useState<{
    fileName: string;
    theirChanges: number;
    conflicts: MergeConflict[];
    settle: (useTheirs: Set<number> | null) => void;
  } | null>(null);
  const askMergeChoices = (fileName: string, theirChanges: number, conflicts: MergeConflict[]) =>
    new Promise<Set<number> | null>((resolve) => {
      setPendingMerge({ fileName, theirChanges, conflicts, settle: (choice) => { setPendingMerge(null); resolve(choice); } });
    });
  /** Last backup clock for the stale-backup reminder; refreshed on open and after every local backup. */
  const [backupAt, setBackupAt] = useState<string | null>(() => getLastBackupAt());
  const refreshBackupAge = () => setBackupAt(getLastBackupAt());
  useEffect(() => {
    if (isDashboardOpen) {
      refreshBackupAge();
      setFilter('');
    }
  }, [isDashboardOpen]);
  const [cloudTab, setCloudTab] = useState<'drive' | 'nextcloud'>('drive');
  // Nextcloud/WebDAV session: server and user are viewer preferences, the
  // password persists only on request, the live session is memory-only.
  const [ncUrl, setNcUrl] = usePersistentUiState('cloud.webdav.url', '');
  const [ncUser, setNcUser] = usePersistentUiState('cloud.webdav.username', '');
  const [ncRemember, setNcRemember] = usePersistentUiState('cloud.webdav.remember', false);
  const [ncPassword, setNcPassword] = useState<string>(() => {
    try {
      return localStorage.getItem('openshotdesigner_ui_cloud.webdav.remember') === 'true'
        ? (localStorage.getItem(NC_PASSWORD_KEY) ?? '')
        : '';
    } catch {
      return '';
    }
  });
  const [nextcloud, setNextcloud] = useState<WebdavConfig | null>(null);
  const [ncFiles, setNcFiles] = useState<WebdavFile[]>([]);
  const [ncBusy, setNcBusy] = useState(false);
  const [ncBusyFile, setNcBusyFile] = useState<string | null>(null);
  /** Project card whose save menu is open; the format resets to .osd every time it opens. */
  const [saveMenuId, setSaveMenuId] = useState<string | null>(null);
  const [saveFormat, setSaveFormat] = useState<'osd' | 'json'>('osd');
  /** The owner's built-in ID wins unless a self-hoster typed their own. */
  const hasBuiltInClientId = GOOGLE_DRIVE_CLIENT_ID_DEFAULT.trim() !== '';
  const effectiveDriveClientId = driveClientId.trim() || GOOGLE_DRIVE_CLIENT_ID_DEFAULT.trim();
  // The revisions list is the one true modal on this screen — it dims the
  // dashboard behind it — so keyboard focus has to stay inside it while open.
  const revisionsDialogRef = useDialogFocusTrap(revisionsProjectId !== null);
  const storageDialogRef = useDialogFocusTrap(storageOpen);
  const driveDialogRef = useDialogFocusTrap(driveOpen);

  if (!isDashboardOpen) return null;
  const query = filter.trim().toLowerCase();
  const groups = groupLibrary(projects, libraryMeta, { query, archived: showArchived });
  const visibleCount = groups.reduce((total, group) => total + group.projects.length, 0);
  const archivedCount = projects.filter((entry) => libraryMeta[entry.id]?.archived).length;
  const workspaces = [...new Set(projects.map((entry) => workspaceOf(entry, libraryMeta)).filter(Boolean))].sort();
  const fileProject = (id: string, patch: LibraryEntryMeta) => setLibraryMeta(patchLibraryMeta(id, patch));

  const handleCreate = () => {
    createNewProject({
      title: newTitle.trim() || 'Untitled production',
      withSampleScenes: startWithSamples,
      projectType: newType || undefined,
      logline: newLogline,
    });
    setNewTitle('');
    setNewType('');
    setNewLogline('');
  };

  /** Commit a parsed file: register media, remap upgraded ids, load, optionally bind. */
  /** Import a parsed file as a project; resolves to its id, or null when it failed. */
  const commitParsedFile = async (
    parsed: ParsedProjectFile,
    bind?: { fileName: string; handle: unknown },
  ): Promise<string | null> => {
    const remapped = await parsed.importAssets();
    const finalProject = applyAssetRemap(parsed.project, remapped);
    const result = loadProjectFromJson(finalProject);
    if (!result.ok) {
      await notice({ title: 'Import failed', message: result.message });
      return null;
    }
    if (bind) bindNativeProjectHandle(result.project.id, bind.fileName, bind.handle);
    return result.project.id;
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    // Read as bytes, not text: v2 packages are ZIP archives. Format is
    // sniffed from the content so a renamed file still imports correctly.
    void (async () => {
      try {
        await commitParsedFile(await parseProjectFileBytes(await file.arrayBuffer()));
      } catch (err) {
        await notice({
          title: 'Import failed',
          message: err instanceof Error ? err.message : 'unknown error',
        });
      }
    })();
    event.target.value = '';
  };

  /** Native Open…: pick a file with a bound handle so Ctrl+S writes back to it. */
  const handleNativeOpen = () => {
    void (async () => {
      try {
        const opened = await openNativeProjectFile();
        if (!opened) {
          // No File System Access API here — fall back to the classic input.
          fileInputRef.current?.click();
          return;
        }
        const remapped = opened.remapped;
        const finalProject = applyAssetRemap(opened.project, remapped);
        const result = loadProjectFromJson(finalProject);
        if (!result.ok) {
          await notice({ title: 'Import failed', message: result.message });
          return;
        }
        bindNativeProjectHandle(result.project.id, opened.fileName, opened.handle);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        await notice({
          title: 'Import failed',
          message: err instanceof Error ? err.message : 'unknown error',
        });
      }
    })();
  };

  const downloadProject = (id: string) => {
    const project = readProject(id);
    if (!project) return;
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `${safeFileName(project.title, 'project').toLowerCase()}_openshotdesigner.json`);
    recordBackup();
    refreshBackupAge();
  };

  /** Full portable package: project + referenced assets (plan §5.2.2). */
  const downloadProjectPackage = (id: string) => {
    const project = readProject(id);
    if (!project) return;
    // Library exports must not steal Ctrl+S's binding from the open workspace.
    // saveNativeProjectFile stamps the backup clock itself on success.
    void saveNativeProjectFile(project, { saveAs: true, bindHandle: false })
      .then(() => refreshBackupAge())
      .catch((error) => {
      if ((error as Error)?.name !== 'AbortError') {
        void notice({
          title: 'Project save failed',
          message: error instanceof Error ? error.message : 'unknown error',
        });
      }
    });
  };

  const connectDrive = async () => {
    setDriveConnecting(true);
    try {
      setDriveToken(await requestDriveAccessToken(effectiveDriveClientId));
    } catch (error) {
      await notice({
        title: 'Google Drive',
        message: error instanceof Error ? error.message : 'Sign-in failed.',
      });
    } finally {
      setDriveConnecting(false);
    }
  };

  const disconnectDrive = () => {
    if (driveToken) void revokeDriveAccessToken(driveToken);
    setDriveToken(null);
    setDriveFiles([]);
  };

  /** A Drive call with one silent token refresh: the hour-long token may have expired between visits. */
  const withDriveToken = async <T,>(call: (token: string) => Promise<T>): Promise<T> => {
    if (!driveToken) throw new Error('Not connected to Google Drive.');
    try {
      return await call(driveToken);
    } catch (error) {
      if (!isDriveUnauthorized(error)) throw error;
      const fresh = await requestDriveAccessToken(effectiveDriveClientId, { silent: true });
      setDriveToken(fresh);
      return call(fresh);
    }
  };

  const refreshDriveFileList = async () => {
    setDriveListBusy(true);
    try {
      setDriveFiles(await withDriveToken((token) => listDrivePackages(token)));
    } catch (error) {
      if (isDriveUnauthorized(error)) setDriveToken(null);
      await notice({ title: 'Google Drive', message: error instanceof Error ? error.message : 'The file list could not be loaded.' });
    } finally {
      setDriveListBusy(false);
    }
  };

  /** Open a Drive project here, remembering which file and version it came from. */
  const importDriveFile = async (file: DriveFileRef) => {
    setDriveBusyFile(file.id);
    try {
      const blob = await withDriveToken((token) => downloadDrivePackage(token, file.id));
      const projectId = await commitParsedFile(await parseProjectFileBytes(await blob.arrayBuffer()));
      if (projectId) {
        writeCloudLink(projectId, 'drive', { fileName: file.name, fileId: file.id, ...(file.modifiedTime ? { version: file.modifiedTime } : {}) });
        const opened = readProject(projectId);
        if (opened) await saveCloudBase(projectId, 'drive', opened);
        await notice({ title: 'Opened from Google Drive', message: `${file.name} is now a project in this browser. Saving it to Drive again updates that file, and asks first if someone else saved it in the meantime.` });
      }
    } catch (error) {
      await notice({ title: 'Open failed', message: error instanceof Error ? error.message : 'unknown error' });
    } finally {
      setDriveBusyFile(null);
    }
  };

  /**
   * Save a project to Drive or Nextcloud. A file this browser opened or saved
   * before is updated only if nobody saved it since (otherwise: save ours as a
   * copy, or replace theirs). A same-named file this browser never saw is
   * never replaced without asking.
   */
  const saveProjectToCloud = async (id: string, provider: CloudProvider) => {
    const label = provider === 'drive' ? 'Google Drive' : 'Nextcloud';
    const server = nextcloud;
    if (provider === 'drive' ? !driveToken : !server) {
      await notice({ title: label, message: 'Open the Cloud button above and connect first.' });
      return;
    }
    // The open project is read live: the library copy can trail it by a debounce.
    const stored = id === project.id ? project : readProject(id);
    if (!stored) return;
    setDriveBusyId(id);
    try {
      const packageBlob = await exportProjectPackageV2(stored);
      const defaultName = `${safeFileName(stored.title, 'project').toLowerCase()}.osd`;
      const link = readCloudLink(id, provider);
      const remote = provider === 'drive'
        ? (await withDriveToken((token) => listDrivePackages(token))).map((file) => ({ name: file.name, modified: file.modifiedTime }))
        : (await listWebdavPackages(server as WebdavConfig)).map((file) => ({ name: file.name, modified: file.modified }));
      const plan = planCloudSave(link, defaultName, remote);
      let fileName = plan.fileName;
      // 'checked' saves only over the version we know (or over nothing); 'replace' overwrites.
      let mode: 'checked' | 'replace' = 'checked';
      if (plan.kind === 'ask') {
        const choice = await choose({
          title: 'A file with this name is already there',
          message: `${fileName} is already in the OpenShotDesigner folder${plan.remoteModified ? ` (saved ${new Date(plan.remoteModified).toLocaleString()})` : ''}.\n\nIt may be an older backup of this project, or someone else's work.`,
          confirmLabel: 'Replace it',
          alternativeLabel: 'Save as a copy',
          danger: true,
        });
        if (choice === 'cancel') return;
        if (choice === 'alternative') fileName = cloudCopyFileName(fileName);
        else mode = 'replace';
      }

      const upload = async (name: string, how: 'checked' | 'replace', blob: Blob = packageBlob, expectedVersion?: string): Promise<{ version?: string; fileId?: string }> => {
        const expected = how === 'replace' ? undefined : expectedVersion ?? (plan.kind === 'update' && name === plan.fileName ? plan.version : null);
        const packageBlob = blob;
        if (provider === 'drive') {
          const ref = await withDriveToken((token) => uploadProjectToDrive({
            accessToken: token,
            fileName: name,
            packageBlob,
            ...(expected === undefined ? {} : { expectedModifiedTime: expected }),
          }));
          return { fileId: ref.id, ...(ref.modifiedTime ? { version: ref.modifiedTime } : {}) };
        }
        const precondition = expected === undefined ? undefined : expected === null ? { ifNoneMatch: true as const } : { ifMatch: expected };
        const saved = await uploadWebdavPackage(server as WebdavConfig, name, packageBlob, fetch, precondition);
        // Not every server returns the new ETag on PUT; read it back from the listing.
        const version = saved.etag ?? (await listWebdavPackages(server as WebdavConfig)).find((file) => file.name === name)?.etag;
        return version ? { version } : {};
      };

      let result: { version?: string; fileId?: string };
      let savedProject: Project = stored;
      try {
        result = await upload(fileName, mode);
      } catch (error) {
        if (!(provider === 'drive' ? isDriveConflict(error) : isWebdavConflict(error))) throw error;
        // Someone saved since. With the copy both started from, merge.
        const base = plan.kind === 'update' ? await readCloudBase(id, provider) : undefined;
        if (base) {
          const remote = provider === 'drive'
            ? (await withDriveToken((token) => listDrivePackages(token))).find((file) => file.name === fileName)
            : undefined;
          const remoteWebdav = provider === 'webdav'
            ? (await listWebdavPackages(server as WebdavConfig)).find((file) => file.name === fileName)
            : undefined;
          const theirVersion = remote?.modifiedTime ?? remoteWebdav?.etag;
          const theirBlob = provider === 'drive'
            ? (remote ? await withDriveToken((token) => downloadDrivePackage(token, remote.id)) : undefined)
            : await downloadWebdavPackage(server as WebdavConfig, fileName);
          if (theirBlob && theirVersion) {
            const parsed = await parseProjectFileBytes(await theirBlob.arrayBuffer());
            const theirs = migrateProject(applyAssetRemap(parsed.project, await parsed.importAssets())).project;
            const { merged, conflicts, theirChanges } = threeWayMerge<Project>(base, stored, theirs);
            let final = merged;
            if (conflicts.length > 0) {
              const choice = await askMergeChoices(fileName, theirChanges, conflicts);
              if (!choice) return;
              final = resolveMergeConflicts(merged, conflicts, choice);
            }
            final = { ...final, id };
            applyMergedProject(id, final, `Merge ${theirChanges} change${theirChanges === 1 ? '' : 's'} from ${label}`);
            result = await upload(fileName, 'checked', await exportProjectPackageV2(final), theirVersion);
            savedProject = final;
            writeCloudLink(id, provider, { fileName, ...result });
            await saveCloudBase(id, provider, final);
            recordBackup();
            refreshBackupAge();
            if (provider === 'drive') void refreshDriveFileList();
            else await refreshNcFileList(server as WebdavConfig);
            await notice({
              title: `Merged and saved to ${label}`,
              message: `${theirChanges} change${theirChanges === 1 ? '' : 's'} from the newer copy merged in${conflicts.length ? `, ${conflicts.length} decided by you` : ''}. Undo (Ctrl+Z) takes the merge back out of this project.`,
            });
            return;
          }
        }
        const choice = await choose({
          title: 'Someone saved a newer copy',
          message: `${fileName} on ${label} was saved again since you opened it here. Saving now would replace that work.\n\nSave yours as a copy to keep both, then compare them.`,
          confirmLabel: 'Replace theirs',
          alternativeLabel: 'Save mine as a copy',
          danger: true,
        });
        if (choice === 'cancel') return;
        if (choice === 'alternative') {
          fileName = cloudCopyFileName(fileName);
          result = await upload(fileName, 'checked');
        } else {
          result = await upload(fileName, 'replace');
        }
      }

      writeCloudLink(id, provider, { fileName, ...result });
      await saveCloudBase(id, provider, savedProject);
      recordBackup();
      refreshBackupAge();
      if (provider === 'drive') void refreshDriveFileList();
      else await refreshNcFileList(server as WebdavConfig);
      await notice({ title: `Saved to ${label}`, message: `${fileName} is saved in the OpenShotDesigner folder.` });
    } catch (error) {
      if (provider === 'drive' && isDriveUnauthorized(error)) setDriveToken(null);
      if (provider === 'webdav' && isWebdavUnauthorized(error)) setNextcloud(null);
      await notice({
        title: `${label} upload failed`,
        message: error instanceof Error ? error.message : 'The upload could not be completed.',
      });
    } finally {
      setDriveBusyId(null);
    }
  };

  const uploadProjectToDriveHandler = (id: string) => saveProjectToCloud(id, 'drive');

  const refreshNcFileList = async (config: WebdavConfig = {
    baseUrl: ncUrl,
    username: ncUser,
    password: ncPassword,
  }): Promise<void> => {
    setNcBusy(true);
    try {
      setNcFiles(await listWebdavPackages(config));
    } catch (error) {
      await notice({
        title: 'Nextcloud',
        message: error instanceof Error ? error.message : 'The file list could not be loaded.',
      });
    } finally {
      setNcBusy(false);
    }
  };

  const connectNextcloud = async () => {
    setNcBusy(true);
    try {
      const config: WebdavConfig = { baseUrl: ncUrl, username: ncUser, password: ncPassword };
      const files = await listWebdavPackages(config);
      setNextcloud(config);
      setNcFiles(files);
      try {
        if (ncRemember) localStorage.setItem(NC_PASSWORD_KEY, ncPassword);
        else localStorage.removeItem(NC_PASSWORD_KEY);
      } catch {
        // Convenience only — the session works without it.
      }
    } catch (error) {
      await notice({
        title: 'Nextcloud',
        message: error instanceof Error ? error.message : 'Sign-in failed.',
      });
    } finally {
      setNcBusy(false);
    }
  };

  const disconnectNextcloud = () => {
    setNextcloud(null);
    setNcFiles([]);
    if (!ncRemember) setNcPassword('');
  };

  const uploadProjectToNextcloud = (id: string) => saveProjectToCloud(id, 'webdav');

  /** Restore a server backup into this browser, through the file-import path. */
  const importWebdavFile = async (file: WebdavFile) => {
    if (!nextcloud) return;
    setNcBusyFile(file.name);
    try {
      const blob = await downloadWebdavPackage(nextcloud, file.name);
      const projectId = await commitParsedFile(await parseProjectFileBytes(await blob.arrayBuffer()));
      if (projectId) {
        writeCloudLink(projectId, 'webdav', { fileName: file.name, ...(file.etag ? { version: file.etag } : {}) });
        const opened = readProject(projectId);
        if (opened) await saveCloudBase(projectId, 'webdav', opened);
        await notice({ title: 'Opened from Nextcloud', message: `${file.name} is now a project in this browser. Saving it to Nextcloud again updates that file, and asks first if someone else saved it in the meantime.` });
      }
    } catch (error) {
      await notice({
        title: 'Import failed',
        message: error instanceof Error ? error.message : 'unknown error',
      });
    } finally {
      setNcBusyFile(null);
    }
  };

  /** Save menu choice: .osd is the default, JSON takes an explicit switch. */
  const runSaveMenu = (id: string) => {
    if (saveFormat === 'json') downloadProject(id);
    else downloadProjectPackage(id);
    setSaveMenuId(null);
  };

  const revisionsProject = revisionsProjectId ? readProject(revisionsProjectId) : null;  const revisionsList = revisionsProject?.revisions || [];

  const handleRestore = (revisionId: string) => {
    if (!revisionsProjectId) return;
    restoreRevision(revisionId, revisionsProjectId);
    setConfirmRestoreId(null);
    setRevisionsProjectId(null);
  };

  const scanStorage = async () => {
    setStorageBusy(true);
    try {
      const saved = projects
        .map((entry) => (entry.id === project.id ? project : readProject(entry.id)))
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
      // Backups and recently deleted projects still need their media.
      saved.push(...await retainedProjects());
      setStorageInspection(await inspectAssetStorage(saved));
    } finally {
      setStorageBusy(false);
    }
  };

  const openStorage = () => {
    setStorageOpen(true);
    setConfirmStorageCleanup(false);
    void scanStorage();
  };

  const cleanStorage = async () => {
    if (!storageInspection?.orphanedIds.length) return;
    setStorageBusy(true);
    try {
      await deleteOrphanedAssets(storageInspection.orphanedIds);
      setConfirmStorageCleanup(false);
      await scanStorage();
    } finally {
      setStorageBusy(false);
    }
  };

  const panel = 'bg-surface border-line text-ink';
  const field = `w-full rounded-lg border px-2.5 py-2 text-sm ${
    'bg-field border-line-strong'
  }`;
  const ghostButton = `px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
    'border-line-strong hover:bg-surface-hover'
  }`;

  return (
    <div
      id="project-dashboard"
      className={`fixed inset-0 z-[70] overflow-y-auto bg-surface-sunken`}
    >
      <div role="group" aria-label="Project library actions" className="bg-surface border-b border-line">
        <div className="library-width flex items-center justify-between gap-2 py-4">
          <div className="flex items-center gap-3 font-semibold tracking-tight sm:text-lg">
            <img src={`${import.meta.env.BASE_URL}open-shot.svg`} alt="" className="size-9" />
            Open Shot Designer
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDriveOpen(true)}
              title={(driveToken || nextcloud) ? 'Cloud backup: connected — manage backups' : 'Cloud backup: sign in and save .osd packages'}
              aria-label="Cloud backup"
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 border-line-strong hover:bg-slate-200 dark:hover:bg-slate-800`}
            >
              <Cloud className={`w-4 h-4 ${driveToken || nextcloud ? 'text-emerald-500' : 'text-accent-ink'}`} /> <span className="hidden sm:inline">Cloud</span>
              {(driveToken || nextcloud) && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden />}
            </button>
            <button
              onClick={openStorage}
              title="Inspect browser media storage"
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 border-line-strong hover:bg-surface-muted`}
            >
              <HardDrive className="w-4 h-4" /> <span className="max-sm:sr-only">Storage</span>
            </button>
            {projects.length > 0 && (
              <button
                onClick={closeDashboard}
                title="Back to the workspace"
                aria-label="Back to the workspace"
                className={`p-2 rounded-lg border border-line-strong hover:bg-surface-muted`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

      </div>
      <div className="library-width py-5 sm:py-9">
        <div className="mb-8">
            <ProjectStarter title={newTitle} samples={startWithSamples} onTitle={setNewTitle}
              projectType={newType} logline={newLogline} onProjectType={setNewType} onLogline={setNewLogline}
              onSamples={setStartWithSamples} onCreate={handleCreate}
              onImport={() => fileInputRef.current?.click()} onOpen={handleNativeOpen}
              onExample={(kind) => {
                const result = loadProjectFromJson(buildExampleProject(kind));
                if (result.ok) setActiveRightTab('overview');
                else void notice({ title: 'Example could not be opened', message: result.message });
              }} />
            <input ref={fileInputRef} type="file" accept=".osd,.json,application/json" onChange={handleImport} className="hidden" />
          {listRecentProjectFiles().length > 0 && (
            <div className="mt-3 text-[11px] opacity-80">
              <span className="font-bold uppercase tracking-wide text-[10px]">Recent files: </span>
              {listRecentProjectFiles().map((entry) => (
                <button
                  key={`${entry.fileName}-${entry.savedAt}`}
                  onClick={handleNativeOpen}
                  title={`Locate ${entry.fileName} (${formatUpdated(entry.savedAt)})`}
                  className="underline underline-offset-2 hover:opacity-100 mr-3"
                >
                  {entry.fileName}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cloud export lives behind the Google button in the header now. */}

        {/* Projects that exist but could not be migrated. Previously these were
            indistinguishable from "not found", so a production simply appeared
            to have vanished. The stored data is untouched; say so plainly. */}
        {unreadable.length > 0 && (
          <div
            className={`mb-4 rounded-2xl border p-4 ${
              'border-amber-300 dark:border-amber-800 bg-warn-soft text-amber-900 dark:text-amber-100'
            }`}
          >
            <h2 className="text-xs font-bold uppercase tracking-wide flex items-center gap-2">
              <Clapperboard className="w-4 h-4" />
              {unreadable.length} project{unreadable.length === 1 ? '' : 's'} could not be opened
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs">
              {unreadable.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.title}</strong>
                  {entry.schemaVersion !== null && ` — saved with schema v${entry.schemaVersion}`}
                  <div className="opacity-80">{entry.message}</div>
                  {entry.issues.length > 0 && (
                    <ul className="mt-0.5 ml-4 list-disc opacity-70">
                      {entry.issues.slice(0, 4).map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] opacity-80">
              Nothing has been deleted or rewritten — the saved data is exactly as it was. This usually
              means the file came from a newer build.
            </p>
          </div>
        )}

        {/* Saved projects */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Your productions</h1>
            <span className="rounded-md bg-surface-muted text-ink-muted px-2 py-0.5 text-xs font-semibold">{projects.length}</span>
          </div>
          {(archivedCount > 0 || showArchived) && (
            <button type="button" aria-pressed={showArchived} onClick={() => setShowArchived((current) => !current)} className={`${ghostButton} ml-auto`}>
              <Archive className="w-3.5 h-3.5" /> {showArchived ? 'Back to current' : `Archived (${archivedCount})`}
            </button>
          )}
          <label className="flex items-center gap-2 border border-line-strong rounded-lg bg-surface text-ink-muted px-3 focus-within:border-accent max-sm:w-full">
            <Search size={16} />
            <input type="search" value={filter} onChange={event => setFilter(event.target.value)}
              className="w-full sm:w-56 py-2 text-sm text-ink outline-none placeholder:text-ink-muted"
              placeholder="Search title, director or workspace" aria-label="Search productions" />
          </label>
        </div>
        {query && !visibleCount && <p role="status" className="py-6 text-sm text-ink-muted">
          No matching productions. <button className="text-accent-ink underline" onClick={() => setFilter('')}>Clear search</button>
        </p>}

        {projects.length === 0 ? (
          <div
            className={`border border-dashed rounded-2xl p-10 text-center ${
              isLight ? 'border-slate-300 bg-white text-slate-500' : 'border-slate-700 text-slate-400'
            }`}
          >
            <Clapperboard className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm font-semibold">No projects yet</p>
            <p className="text-xs mt-1">Name your production above and press Create to get started.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {groups.map((group) => (
              <React.Fragment key={group.workspace || 'unfiled'}>
                {(groups.length > 1 || group.workspace) && (
                  <h2 className="mt-2 text-xs font-bold uppercase tracking-wide text-ink-muted">{group.workspace || 'No workspace'}</h2>
                )}
                {group.projects.map((entry) => {
              const isActive = entry.id === activeProjectId;
              return (
                <div
                  key={entry.id}
                  className={`library-project ${panel}`}
                >
                  <div className="library-frame" aria-hidden="true">
                    <ProjectImage imageRef={entry.coverImageId} alt="" className="size-full rounded-[inherit] object-cover" fallback={<Clapperboard size={30} />} />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    {renamingId === entry.id ? (
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onBlur={() => {
                          renameProject(entry.id, renameValue);
                          setRenamingId(null);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            renameProject(entry.id, renameValue);
                            setRenamingId(null);
                          }
                          if (event.key === 'Escape') setRenamingId(null);
                        }}
                        className={`${field} py-1 text-sm font-semibold`}
                      />
                    ) : (
                      <button
                        onClick={() => openProjectById(entry.id)}
                        className="text-left font-semibold text-base wrap-anywhere leading-snug hover:text-accent-ink transition-colors"
                      >
                        {entry.title}
                      </button>
                    )}
                    {isActive && (
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 text-accent-ink text-[10px] font-bold uppercase flex-shrink-0">
                        Open
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3 h-3" /> {entry.setupCount} scene{entry.setupCount === 1 ? '' : 's'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Camera className="w-3 h-3" /> {entry.shotCount} shot{entry.shotCount === 1 ? '' : 's'}
                    </span>
                    {entry.hasScript && (
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3" /> Script
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted break-words">
                    {entry.director ? `${entry.director} · ` : ''}saved {formatUpdated(entry.updatedAt)}
                  </p>
                  <LibraryCardProgress entry={entry} project={isActive ? project : null} />

                  </div>
                  <div className="library-actions">
                    <button
                      onClick={() => openProjectById(entry.id)}
                      className="library-open rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-semibold"
                    >
                      {isActive ? 'Continue' : 'Open'}
                      <ArrowRight size={16} />
                    </button>
                    <button
                      onClick={() => {
                        setRenamingId(entry.id);
                        setRenameValue(entry.title);
                      }}
                      title="Rename"
                      aria-label="Rename"
                      className={ghostButton}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button onClick={() => duplicateProject(entry.id)} title="Duplicate" aria-label="Duplicate" className={ghostButton}>
                      <Copy className="w-3 h-3" />
                    </button>
                    <div className="relative">
                      <button
                        onClick={() => {
                          setSaveFormat('osd');
                          setSaveMenuId(saveMenuId === entry.id ? null : entry.id);
                        }}
                        title="Save project file (.osd recommended)"
                        aria-label="Save project file"
                        aria-expanded={saveMenuId === entry.id}
                        className={ghostButton}
                      >
                        <Save className="w-3 h-3" />
                      </button>
                      {saveMenuId === entry.id && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setSaveMenuId(null)} />
                          <div
                            role="dialog"
                            aria-label="Save project file format"
                            className={`absolute -left-16 top-full mt-1.5 w-60 border rounded-xl shadow-2xl p-2.5 z-50 space-y-1 ${
                              'bg-surface border-line text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            <label className={`flex items-start gap-2 p-2 rounded-lg cursor-pointer text-xs hover:bg-surface-hover`}>
                              <input
                                type="radio"
                                name={`save-format-${entry.id}`}
                                checked={saveFormat === 'osd'}
                                onChange={() => setSaveFormat('osd')}
                                className="accent-sky-600 mt-0.5"
                              />
                              <span>
                                <strong>.osd package</strong>
                                <span className={`block text-[10px] text-ink-muted`}>
                                  Project + all images. The backup to take.
                                </span>
                              </span>
                            </label>
                            <label className={`flex items-start gap-2 p-2 rounded-lg cursor-pointer text-xs hover:bg-surface-hover`}>
                              <input
                                type="radio"
                                name={`save-format-${entry.id}`}
                                checked={saveFormat === 'json'}
                                onChange={() => setSaveFormat('json')}
                                className="accent-sky-600 mt-0.5"
                              />
                              <span>
                                <strong>JSON</strong>
                                <span className={`block text-[10px] text-ink-muted`}>
                                  Project only, no media. For experts and version control.
                                </span>
                              </span>
                            </label>
                            <div className="flex gap-1.5 pt-1">
                              <button
                                onClick={() => runSaveMenu(entry.id)}
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                              >
                                Save
                              </button>
                              <button onClick={() => setSaveMenuId(null)} className={ghostButton}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      onClick={() => void uploadProjectToDriveHandler(entry.id)}
                      disabled={!driveToken || driveBusyId !== null}
                      title={driveToken ? 'Save .osd project to Google Drive' : 'Connect Google Drive in the cloud dialog first'}
                      aria-label="Save .osd project to Google Drive"
                      className={`${ghostButton} disabled:opacity-40`}
                    >
                      <Upload className="w-3 h-3" />{driveBusyId === entry.id ? '…' : ''}
                    </button>
                    <button
                      onClick={() => void uploadProjectToNextcloud(entry.id)}
                      disabled={!nextcloud || driveBusyId !== null}
                      title={nextcloud ? 'Save .osd project to Nextcloud' : 'Connect Nextcloud in the cloud dialog first'}
                      aria-label="Save .osd project to Nextcloud"
                      className={`${ghostButton} disabled:opacity-40`}
                    >
                      <Server className="w-3 h-3" />{driveBusyId === entry.id ? '…' : ''}
                    </button>
                    <button
                      onClick={() => {
                        setRevisionsProjectId(entry.id);
                        setConfirmRestoreId(null);
                      }}
                      title="Named revisions"
                      aria-label="Named revisions"
                      className={ghostButton}
                    >
                      <History className="w-3 h-3" />
                      {(readProject(entry.id)?.revisions?.length || 0) > 0 && (
                        <span className="font-mono">{readProject(entry.id)?.revisions?.length}</span>
                      )}
                    </button>

                    <LibraryCardFiling
                      entry={entry}
                      workspace={workspaceOf(entry, libraryMeta)}
                      workspaces={workspaces}
                      archived={!!libraryMeta[entry.id]?.archived}
                      className={ghostButton}
                      onChange={(patch) => fileProject(entry.id, patch)}
                    />
                    <DailyBackupsButton projectId={entry.id} title={entry.title} className={ghostButton} />

                    {confirmDeleteId === entry.id ? (
                      <span className="flex items-center gap-1 ml-auto">
                        <button
                          onClick={() => {
                            deleteProjectById(entry.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                        >
                          Delete
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)} className={ghostButton}>
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(entry.id)}
                        title="Delete project"
                        aria-label="Delete project"
                        className={`${ghostButton} ml-auto text-rose-500`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
                })}
              </React.Fragment>
            ))}
          </div>
        )}

        <RecentlyDeleted className={ghostButton} refreshKey={projects.length} />

        {projects.length > 0 && backupIsStale(backupAt) && (
          <div className="mt-5 flex items-center gap-3 text-xs text-ink-muted">
            <History className="size-4 shrink-0 text-warn" />
            <p><strong className="text-warn">Last backup: {backupAgeText(backupAt)}.</strong> Projects are saved in this browser only.
              {' '}Save a project file or <button onClick={() => setDriveOpen(true)} className="text-accent-ink underline underline-offset-2">set up cloud backup</button>.
            </p>
          </div>
        )}
        {/* Release footer: version, licence, discrete support links. */}
        <footer
          className={`mt-10 pt-5 border-t flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs ${
            'border-line text-ink-subtle'
          }`}
        >
          <span className="font-mono">Open Shot Designer v{APP_VERSION}</span>
          <span aria-hidden="true">·</span>
          <span>Free &amp; open source (GPL-3.0)</span>
          <span aria-hidden="true">·</span>
          <a
            href={SPONSOR_LINKS.github}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 hover:underline"
          >
            <Heart className="w-3 h-3" /> Sponsor
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={SPONSOR_LINKS.coffee}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 hover:underline"
          >
            <Coffee className="w-3 h-3" /> Buy me a coffee
          </a>
        </footer>

        {pendingMerge && (
          <MergeConflictDialog
            fileName={pendingMerge.fileName}
            theirChanges={pendingMerge.theirChanges}
            conflicts={pendingMerge.conflicts}
            onApply={(useTheirs) => pendingMerge.settle(useTheirs)}
            onCancel={() => pendingMerge.settle(null)}
          />
        )}

        {/* Google Drive backup: manual one-way .osd export. Backup dialog,
            not sync: nothing uploads itself. */}
        {driveOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <div
              className={`absolute inset-0 bg-slate-950/40 dark:bg-black/60`}
              onClick={() => setDriveOpen(false)}
            />
            <div
              ref={driveDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="dashboard-drive-title"
              tabIndex={-1}
              className={`relative w-full max-w-lg border rounded-2xl shadow-2xl p-4 ${panel}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="dashboard-drive-title" className="text-sm font-bold flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-sky-500" /> Cloud backup
                  </h3>
                  <p className={`text-[11px] mt-1 text-ink-muted`}>
                    Manual one-way .osd backups — Google Drive or your own Nextcloud/WebDAV server.
                    Re-saving refreshes its file. Needs internet; everything else keeps working offline.
                  </p>
                  <div className="flex gap-1.5 mt-2.5" role="tablist" aria-label="Cloud provider">
                    <button
                      role="tab"
                      aria-selected={cloudTab === 'drive'}
                      onClick={() => setCloudTab('drive')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
                        cloudTab === 'drive'
                          ? 'bg-sky-600 text-white'
                          : isLight ? 'border border-slate-300 text-slate-600 hover:bg-slate-100' : 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Cloud className="w-3.5 h-3.5" /> Google Drive
                    </button>
                    <button
                      role="tab"
                      aria-selected={cloudTab === 'nextcloud'}
                      onClick={() => setCloudTab('nextcloud')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
                        cloudTab === 'nextcloud'
                          ? 'bg-sky-600 text-white'
                          : isLight ? 'border border-slate-300 text-slate-600 hover:bg-slate-100' : 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Server className="w-3.5 h-3.5" /> Nextcloud
                    </button>
                  </div>
                </div>
                <button onClick={() => setDriveOpen(false)} aria-label="Close cloud backup" className={ghostButton}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {cloudTab === 'drive' && (
              <div className="mt-4">
                {driveToken ? (
                  <button onClick={disconnectDrive} className={`${ghostButton} justify-center py-2 w-fit`} title="Sign out of Google Drive on this browser">
                    <Cloud className="w-3.5 h-3.5" /> Connected — disconnect
                  </button>
                ) : hasBuiltInClientId ? (
                  <button
                    onClick={() => void connectDrive()}
                    disabled={driveConnecting}
                    className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5 w-fit"
                    title="Sign in with Google"
                  >
                    <Cloud className="w-4 h-4" /> {driveConnecting ? 'Connecting…' : 'Connect with Google'}
                  </button>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                    <input
                      value={driveClientId}
                      onChange={(event) => setDriveClientId(event.target.value.trim())}
                      placeholder="Google OAuth Client ID (see setup steps)"
                      aria-label="Google OAuth Client ID"
                      className={`${field} sm:flex-1 font-mono text-xs`}
                    />
                    <button
                      onClick={() => void connectDrive()}
                      disabled={driveConnecting || effectiveDriveClientId === ''}
                      className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
                      title={effectiveDriveClientId === '' ? 'Enter your OAuth Client ID first' : 'Sign in with Google'}
                    >
                      <Cloud className="w-4 h-4" /> {driveConnecting ? 'Connecting…' : 'Connect'}
                    </button>
                  </div>
                )}

              <details className={`mt-3 text-[11px] text-ink-muted`}>
                <summary className="cursor-pointer font-semibold hover:underline w-fit">
                  {hasBuiltInClientId ? 'Self-hosting? Use your own Client ID' : 'One-time setup: get your own Client ID'}
                </summary>
                {hasBuiltInClientId ? (
                  <div className="mt-1.5 space-y-2">
                    <p>This copy comes with sign-in ready. Only if you host the app yourself (own domain),
                      register your own OAuth Client ID — origins are bound to it — and paste it here:</p>
                    <input
                      value={driveClientId}
                      onChange={(event) => setDriveClientId(event.target.value.trim())}
                      placeholder="Your own Google OAuth Client ID (overrides the built-in one)"
                      aria-label="Own Google OAuth Client ID"
                      className={`${field} font-mono text-xs`}
                    />
                  </div>
                ) : (
                  <ol className="mt-1.5 ml-4 list-decimal space-y-1">
                    <li>Open the Google Cloud Console → APIs &amp; Services → Credentials.</li>
                    <li>Create Credentials → OAuth client ID → application type “Web application”.</li>
                    <li>Under Authorized JavaScript origins add this site's address (and http://localhost:3000 for local use).</li>
                    <li>Enable the Google Drive API under APIs &amp; Services → Library.</li>
                    <li>Paste the Client ID above and press Connect. The app only ever asks for access to files it created itself.</li>
                  </ol>
                )}
              </details>

              {driveToken && (
                <div className="mt-3">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide opacity-60">
                      Projects on your Drive {driveFiles.length > 0 && `(${driveFiles.length})`}
                    </span>
                    <button onClick={() => void refreshDriveFileList()} disabled={driveListBusy} className={ghostButton}>
                      {driveListBusy ? 'Loading…' : driveFiles.length ? 'Refresh' : 'Show'}
                    </button>
                  </div>
                  {driveFiles.length > 0 && (
                    <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                      {driveFiles.map((file) => (
                        <li key={file.id} className="border rounded-xl px-3 py-2 flex items-center justify-between gap-2 border-line">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{file.name}</div>
                            <div className="text-[10px] text-ink-muted">
                              {[file.modifiedTime ? `saved ${new Date(file.modifiedTime).toLocaleString()}` : undefined, file.size !== undefined ? formatBytes(file.size) : undefined].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                          <button
                            onClick={() => void importDriveFile(file)}
                            disabled={driveBusyFile !== null}
                            title={`Open ${file.name} as a project in this browser`}
                            className={`${ghostButton} flex-shrink-0 disabled:opacity-40`}
                          >
                            <Download className="w-3 h-3" /> {driveBusyFile === file.id ? 'Opening…' : 'Open'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <p className={`mt-3 text-[11px] text-ink-muted`}>
                To save: press the Drive button on any production below. A project opened from Drive saves back to the same file, and you are asked first if someone else saved it since.
              </p>
              </div>
              )}

              {cloudTab === 'nextcloud' && (
              <div className="mt-4">
                {nextcloud ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold flex items-center gap-1.5 text-ink-soft`}>
                      <Server className="w-3.5 h-3.5 text-emerald-500" /> Connected to {hostOf(nextcloud.baseUrl)}
                    </span>
                    <button onClick={() => void refreshNcFileList()} disabled={ncBusy} className={ghostButton}>
                      {ncBusy ? 'Refreshing…' : 'Refresh'}
                    </button>
                    <button onClick={disconnectNextcloud} className={ghostButton} title="Forget this server on this browser">
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      value={ncUrl}
                      onChange={(event) => setNcUrl(event.target.value.trim())}
                      placeholder="Server address, e.g. https://cloud.example.com/remote.php/dav/files/alex"
                      aria-label="Nextcloud server address"
                      className={`${field} font-mono text-xs`}
                    />
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={ncUser}
                        onChange={(event) => setNcUser(event.target.value)}
                        placeholder="User name"
                        aria-label="Nextcloud user name"
                        autoComplete="username"
                        className={`${field} sm:flex-1 text-xs`}
                      />
                      <input
                        type="password"
                        value={ncPassword}
                        onChange={(event) => setNcPassword(event.target.value)}
                        placeholder="Password or app password"
                        aria-label="Nextcloud password or app password"
                        autoComplete="current-password"
                        className={`${field} sm:flex-1 font-mono text-xs`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => void connectNextcloud()}
                        disabled={ncBusy || ncUrl.trim() === '' || ncUser === '' || ncPassword === ''}
                        className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
                        title="Connect to Nextcloud"
                      >
                        <Server className="w-4 h-4" /> {ncBusy ? 'Connecting…' : 'Connect'}
                      </button>
                      <label className={`flex items-center gap-1.5 text-[11px] cursor-pointer text-ink-muted`} title="Keep the password in this browser for next time">
                        <input
                          type="checkbox"
                          checked={ncRemember}
                          onChange={(event) => setNcRemember(event.target.checked)}
                          className="accent-sky-600"
                        />
                        Remember password
                      </label>
                    </div>
                  </div>
                )}

                {nextcloud && (
                  <div className="mt-3">
                    <div className="text-[10px] font-bold uppercase tracking-wide opacity-60 mb-1.5">
                      Backups on this server {ncFiles.length > 0 && `(${ncFiles.length})`}
                    </div>
                    {ncFiles.length === 0 ? (
                      <p className={`text-[11px] text-ink-muted`}>
                        Nothing here yet — press the server button on a production below to save its first backup.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                        {ncFiles.map((file) => (
                          <li
                            key={file.href}
                            className={`border rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                              'border-line'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{file.name}</div>
                              {file.size !== undefined && (
                                <div className={`text-[10px] text-ink-subtle`}>
                                  {formatBytes(file.size)}
                                </div>
                              )}
                            </div>
                            <button
                              onClick={() => void importWebdavFile(file)}
                              disabled={ncBusyFile !== null}
                              title={`Import ${file.name} as a project in this browser`}
                              className={`${ghostButton} flex-shrink-0 disabled:opacity-40`}
                            >
                              <Download className="w-3 h-3" /> {ncBusyFile === file.name ? 'Opening…' : 'Open'}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <details className={`mt-3 text-[11px] text-ink-muted`}>
                  <summary className="cursor-pointer font-semibold hover:underline w-fit">
                    Where is the address? Use an app password
                  </summary>
                  <div className="mt-1.5 space-y-1">
                    <p>Nextcloud: Files app → Settings → “Copy WebDAV address” (ends in <span className="font-mono">/dav/files/&lt;you&gt;</span>). Then Personal settings → Security → Devices &amp; sessions → Create an app password — your main password stays out of this browser.</p>
                    <p>Plain WebDAV shares work too: anything answering PROPFIND/PUT/GET with Basic auth.</p>
                  </div>
                </details>

                <p className={`mt-3 text-[11px] text-ink-muted`}>
                  To save: press the server button on any production below. To open: press Open beside a file. Saving it again updates that file, and you are asked first if someone else saved it since.
                </p>
              </div>
              )}
            </div>
          </div>
        )}

        {storageOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <div
              className={`absolute inset-0 bg-slate-950/40 dark:bg-black/60`}
              onClick={() => setStorageOpen(false)}
            />
            <div
              ref={storageDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="dashboard-storage-title"
              tabIndex={-1}
              className={`relative w-full max-w-lg border rounded-2xl shadow-2xl p-4 ${panel}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="dashboard-storage-title" className="text-sm font-bold flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-accent-ink" /> Browser media storage
                  </h3>
                  <p className={`text-[11px] mt-1 text-ink-muted`}>
                    Checks attached media against every saved project. Cleanup never removes a file still referenced by a project.
                  </p>
                </div>
                <button onClick={() => setStorageOpen(false)} aria-label="Close storage inspector" className={ghostButton}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {storageBusy && !storageInspection ? (
                <p className="py-8 text-center text-xs opacity-60">Scanning media…</p>
              ) : storageInspection ? (
                <>
                  <div className="grid grid-cols-3 gap-2 my-4">
                    {[
                      ['Stored', formatBytes(storageInspection.storedBytes)],
                      ['In projects', formatBytes(storageInspection.referencedBytes)],
                      ['Orphaned', formatBytes(storageInspection.orphanedBytes)],
                    ].map(([label, value]) => (
                      <div key={label} className={`rounded-xl border p-2.5 border-line bg-surface-sunken`}>
                        <div className="text-[10px] font-bold uppercase opacity-50">{label}</div>
                        <div className="text-sm font-mono font-bold mt-0.5">{value}</div>
                      </div>
                    ))}
                  </div>
                  <div className={`rounded-xl border p-3 text-xs border-line`}>
                    <div className="flex justify-between gap-3"><span>Stored files</span><strong>{storageInspection.assets.length}</strong></div>
                    <div className="flex justify-between gap-3 mt-1"><span>Unreferenced files</span><strong>{storageInspection.orphanedIds.length}</strong></div>
                    <div className={`flex justify-between gap-3 mt-1 ${storageInspection.missingIds.length ? 'text-rose-500' : ''}`}>
                      <span>Missing referenced files</span><strong>{storageInspection.missingIds.length}</strong>
                    </div>
                  </div>
                  {storageInspection.missingIds.length > 0 && (
                    <p className="mt-3 text-[11px] text-rose-500">
                      Some project media is missing. Export a package from a device that still has the files, then import it here.
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button onClick={() => void scanStorage()} disabled={storageBusy} className={ghostButton}>
                      {storageBusy ? 'Scanning…' : 'Scan again'}
                    </button>
                    {storageInspection.orphanedIds.length > 0 && (
                      confirmStorageCleanup ? (
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] opacity-60">Delete {storageInspection.orphanedIds.length} file(s)?</span>
                          <button onClick={() => void cleanStorage()} disabled={storageBusy} className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold">Delete</button>
                          <button onClick={() => setConfirmStorageCleanup(false)} className={ghostButton}>Cancel</button>
                        </span>
                      ) : (
                        <button onClick={() => setConfirmStorageCleanup(true)} className={`${ghostButton} text-rose-500`}>
                          <Trash2 className="w-3 h-3" /> Clean orphaned media
                        </button>
                      )
                    )}
                  </div>
                </>
              ) : (
                <p className="py-8 text-center text-xs text-rose-500">Storage could not be inspected.</p>
              )}
            </div>
          </div>
        )}

        {/* Revisions list for one project (named milestones, plan §13.2) */}
        {revisionsProject && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <div
              className={`absolute inset-0 bg-slate-950/40 dark:bg-black/60`}
              onClick={() => {
                setRevisionsProjectId(null);
                setConfirmRestoreId(null);
              }}
            />
            <div
              ref={revisionsDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="dashboard-revisions-title"
              tabIndex={-1}
              className={`relative w-full max-w-md border rounded-2xl shadow-2xl p-4 ${panel}`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h3 id="dashboard-revisions-title" className="text-sm font-bold flex items-center gap-1.5">
                    <History className="w-4 h-4 text-accent-ink" /> Revisions — {revisionsProject.title}
                  </h3>
                  <p className={`text-[11px] mt-0.5 text-ink-muted`}>
                    Named milestones of this production. Restoring keeps the revision history — a safety revision is saved first.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setRevisionsProjectId(null);
                    setConfirmRestoreId(null);
                  }}
                  title="Close"
                  aria-label="Close"
                  className={`p-1.5 rounded-lg border border-line-strong hover:bg-surface-hover`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {revisionsList.length === 0 ? (
                <p className={`text-xs py-6 text-center text-ink-subtle`}>
                  No revisions saved yet. Use “Save revision…” in the top bar to mark one.
                </p>
              ) : (
                <ul className="max-h-72 overflow-y-auto space-y-1.5">
                  {[...revisionsList].reverse().map((revision) => (
                    <li
                      key={revision.id}
                      className={`border rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                        'border-line'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{revision.name}</div>
                        <div className={`text-[10px] text-ink-subtle`}>
                          {new Date(revision.createdAt).toLocaleString()}
                          {revision.note ? ` · ${revision.note}` : ''}
                        </div>
                      </div>
                      {confirmRestoreId === revision.id ? (
                        <span className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => handleRestore(revision.id)}
                            className="px-2 py-1 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold"
                          >
                            Confirm
                          </button>
                          <button onClick={() => setConfirmRestoreId(null)} className={ghostButton}>
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setConfirmRestoreId(revision.id)}
                          title="Restore this revision"
                          className={`${ghostButton} flex-shrink-0`}
                        >
                          Restore
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
