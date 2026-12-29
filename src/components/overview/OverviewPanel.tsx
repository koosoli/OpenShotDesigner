import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronRight, Clapperboard, FileText, ImagePlus, ListOrdered, Package, PencilRuler, Printer, Share2, Waypoints, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { updateProductionDetailsCommand, type ProductionDetailsUpdate } from '../../domain/commands/productionDetails';
import { setProjectSectionCommand } from '../../domain/commands/projectSection';
import { setStoryBoardCommand } from '../../domain/commands/story';
import { todayIso } from '../../domain/scheduling';
import { emptyStoryBoard } from '../../domain/story/logic';
import { deriveOverview, headlineOf, isClientType, PROJECT_TYPES, type StageId } from '../../domain/workspace/overview';
import { storeImageAsset } from '../../utils/assetImages';
import { keyFrameImage } from '../../utils/storyboardFrames';
import { ProjectImage } from '../common/ProjectImage';
import { useDismiss } from '../common/useDismiss';
import { useDialogs } from '../dialog/DialogProvider';
import { ShareActions } from '../share/ShareActions';
import { ShootSummary } from './ShootSummary';
import { useLanguage } from '../../i18n/LanguageContext';
import { requestScheduleView, type ScheduleView } from '../../utils/uiPrefs';
import { overviewStageAction, overviewStageDetail } from '../../i18n/catalogDisplay';
import type { I18nKey } from '../../i18n/dictionary';

/** Stage names by id; the domain keeps its English titles. Detail/action
 *  are domain text localised for display in `i18n/catalogDisplay`. */
const STAGE_TITLE_KEYS: Record<StageId, I18nKey> = {
  story: 'overview.stage.story', script: 'overview.stage.script', storyboard: 'overview.stage.storyboard',
  shots: 'overview.stage.shots', schedule: 'overview.stage.schedule', brief: 'overview.stage.brief',
  concept: 'overview.stage.concept', delivery: 'overview.stage.delivery',
};

const stageIcons: Record<StageId, typeof FileText> = {
  story: Waypoints, script: FileText, storyboard: Clapperboard, shots: ListOrdered, schedule: CalendarDays,
  brief: BookOpen, concept: Waypoints, delivery: Package,
};

const overlayButton = 'flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink shadow-sm hover:bg-surface-hover';

/** Reads as text until you point at it or type in it. */
const inlineField = '-mx-2 block w-[calc(100%+1rem)] min-w-0 rounded-lg border border-transparent bg-transparent px-2 py-0.5 text-ink placeholder:text-ink-muted hover:border-line focus:border-line-strong focus:bg-field';

const toolButton = 'flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-hover';

const imageIn = (data: DataTransfer | null) => [...(data?.files ?? [])].find((file) => file.type.startsWith('image/'));

export const OverviewPanel: React.FC = () => {
  const { t, lang, edition } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { setActiveRightTab, openExportModal } = useWorkspaceUI();
  const { notice } = useDialogs();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const shareMenu = useRef<HTMLDivElement>(null);
  useDismiss(sharing, useCallback(() => setSharing(false), []), shareMenu);

  const overview = deriveOverview(project, todayIso());
  const client = isClientType(project.projectType);
  const headline = headlineOf(project);
  const headlineLabel = client ? t('overview.keyMessage') : t('overview.logline');
  const next = overview.stages.find((stage) => stage.status === 'next');
  const allDone = overview.stages.every((stage) => stage.status === 'done');
  const shots = project.setups.flatMap((setup) => setup.shots);
  const frames = shots
    .flatMap((shot) => {
      const image = keyFrameImage(shot);
      return image ? [{ id: shot.id, image, label: shot.shotNumber, name: shot.name }] : [];
    })
    .slice(0, 6);
  const scenes = (project.scriptScenes ?? []).filter((scene) => !scene.omitted).length || project.setups.length;
  const facts: Array<[string, number, RightTab]> = [
    [t('overview.factScenes'), scenes, 'script'],
    [t('overview.factShots'), shots.length, 'shots'],
    [t('overview.factShootDays'), project.productionDays?.length ?? 0, 'schedule'],
  ];

  const setCover = (coverImageId: string | undefined, description: string) =>
    runCommand(setProjectSectionCommand, { sections: { coverImageId }, description }, { domain: 'project' });

  const saveDetails = (updates: ProductionDetailsUpdate) =>
    runCommand(updateProductionDetailsCommand, { updates }, { domain: 'project' });
  const saveDetail = (updates: ProductionDetailsUpdate, before: string, input: HTMLInputElement) => {
    if (input.value !== before) saveDetails(updates);
    // An emptied name goes back to the old one rather than leaving a blank box.
    if (!input.value.trim()) input.value = before;
  };
  const commitOnEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
  };
  const details: Array<{ label: string; value: string; save: (value: string) => void }> = [
    { label: t('overview.director'), value: project.director ?? '', save: (director) => saveDetails({ director }) },
    { label: t('overview.cinematographer'), value: project.cinematographer ?? '', save: (cinematographer) => saveDetails({ cinematographer }) },
    { label: t('overview.productionCompany'), value: project.productionCompany ?? '', save: (productionCompany) => saveDetails({ productionCompany }) },
    {
      label: t('overview.client'),
      value: project.brief?.client ?? '',
      save: (name) => runCommand(setProjectSectionCommand, { sections: { brief: { ...project.brief, client: name } }, description: 'Edit client' }, { domain: 'project' }),
    },
  ];

  const addCover = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const { assetId } = await storeImageAsset(file, { maxSize: 1920, source: 'project cover' });
      setCover(assetId, 'Set cover image');
    } catch (error) {
      await notice({ title: t('overview.imageNotAdded'), message: error instanceof Error ? error.message : t('overview.imageUnreadable') });
    } finally {
      setBusy(false);
    }
  };

  // 中国版 home: 今日总览 — today's call sheet, scene progress, attendance
  // and the day report on one screen, tomorrow below. Read-only summary;
  // each card opens the real module (统筹/通告单/出勤表/日报）.
  const today = todayIso();
  const tomorrowDate = new Date(`${today}T00:00:00`);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);
  const days = [...(project.productionDays ?? [])].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const todayDay = days.find((day) => day.date === today);
  const nextDay = days.find((day) => !!day.date && day.date > today);
  const tomorrowDay = days.find((day) => day.date === tomorrow);
  const openSchedule = (view: ScheduleView) => { requestScheduleView(view); setActiveRightTab('schedule'); };
  const todayCards: Array<{ title: string; lines: string[]; action: string; onOpen: () => void }> = [
    {
      title: t('cn.todayCallSheet'),
      lines: todayDay
        ? [todayDay.name, todayDay.crewCall ? t('cn.crewCall', { time: todayDay.crewCall }) : '',
           todayDay.plannedWrap ? t('cn.wrap', { time: todayDay.plannedWrap }) : '',
           todayDay.callSheet?.status === 'final' ? t('cn.callSheetFinal') : t('cn.callSheetDraft')].filter(Boolean)
        : [t('cn.noShootToday'), ...(nextDay ? [`${t('cn.nextShootDay')}: ${nextDay.date} ${nextDay.name}`] : [])],
      action: t('cn.openCallSheet'), onOpen: () => openSchedule('callsheets'),
    },
    {
      title: t('cn.sceneProgress'),
      lines: [t('cn.scenesDone', { done: overview.shoot.shot, total: overview.shoot.total }),
        ...(todayDay ? [t('cn.scenesToday', { count: todayDay.scheduleBlockIds.length })] : [])],
      action: t('cn.openShotList'), onOpen: () => setActiveRightTab('shots'),
    },
    {
      title: t('cn.attendance'),
      lines: [t('cn.peopleTotal', { count: project.people?.length ?? 0 }),
        ...(todayDay?.callSheet?.personCalls?.length
          ? [t('cn.personCalls', { count: todayDay.callSheet.personCalls.length })] : [])],
      action: t('cn.openAttendance'), onOpen: () => openSchedule('dood'),
    },
    {
      title: t('cn.dayReport'),
      lines: [todayDay ? todayDay.name : t('cn.noShootToday')],
      action: t('cn.openDayReport'), onOpen: () => openSchedule('dpr'),
    },
    {
      title: t('cn.tomorrow'),
      lines: tomorrowDay
        ? [tomorrowDay.name, tomorrowDay.crewCall ? t('cn.crewCall', { time: tomorrowDay.crewCall }) : ''].filter(Boolean)
        : [t('cn.noTomorrow')],
      action: t('cn.openSchedule'), onOpen: () => openSchedule('stripboard'),
    },
    {
      title: t('cn.stageProgress'),
      lines: overview.stages.map((stage) => `${t(STAGE_TITLE_KEYS[stage.id])} ${Math.round(stage.progress * 100)}%`),
      action: t('cn.openSchedule'), onOpen: () => openSchedule('calendar'),
    },
  ];

  const saveHeadline = (value: string) => {
    if (value === headline) return;
    if (client) {
      runCommand(setProjectSectionCommand, { sections: { brief: { ...project.brief, keyMessage: value } }, description: 'Edit key message' }, { domain: 'project' });
    } else {
      runCommand(setStoryBoardCommand, { board: { ...(project.storyBoard ?? emptyStoryBoard()), logline: value }, description: 'Edit logline' }, { domain: 'project' });
    }
  };

  return (
    <div
      tabIndex={-1}
      className="h-full overflow-auto bg-surface-sunken text-ink focus:outline-none"
      onPaste={(event) => {
        // Pasting a picture anywhere on the overview sets the cover; text pastes are untouched.
        const file = imageIn(event.clipboardData);
        if (!file) return;
        event.preventDefault();
        void addCover(file);
      }}
    >
      <div className="@container mx-auto flex max-w-6xl flex-col gap-5 p-4 sm:px-6 sm:py-5">
        {edition === 'cn' && (
          <section aria-label={t('cn.todayTitle')}>
            <h3 className="mb-2 text-base font-semibold">{t('cn.todayTitle')} · {today}</h3>
            <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @3xl:grid-cols-3">
              {todayCards.map((card) => (
                <button key={card.title} type="button" onClick={card.onOpen}
                  className="rounded-2xl border border-line bg-surface p-3.5 text-left hover:border-accent hover:shadow-md">
                  <span className="text-sm font-semibold">{card.title}</span>
                  {card.lines.map((line) => (
                    <span key={line} className="mt-1 block text-xs text-ink-muted">{line}</span>
                  ))}
                  <span className="mt-2 flex items-center gap-1 text-xs font-semibold text-accent-ink">
                    {card.action} <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
        <section
          aria-label={t('overview.coverAndSummary')}
          className="grid overflow-hidden rounded-3xl border border-line bg-surface shadow-sm @3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          <div
            className={`relative min-h-52 ${dragging ? 'ring-4 ring-inset ring-accent' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={(event) => { event.preventDefault(); setDragging(false); void addCover(imageIn(event.dataTransfer)); }}
          >
            <ProjectImage
              imageRef={project.coverImageId}
              alt={t('overview.coverFor', { title: project.title })}
              className="absolute inset-0 size-full object-cover"
              fallback={(
                <button type="button" onClick={() => fileRef.current?.click()} className="group absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-indigo-500/25 via-violet-500/10 to-emerald-500/15 p-4 text-center text-ink-muted hover:from-indigo-500/35">
                  <span className="grid size-12 place-items-center rounded-2xl bg-surface shadow-sm group-hover:scale-105 motion-safe:transition-transform">
                    <ImagePlus className="size-6 text-accent-ink" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-ink">{t('overview.addCoverImage')}</span>
                  <span className="text-xs">{t('overview.addCoverHint')}</span>
                </button>
              )}
            />
            {project.coverImageId && (
              <div className="absolute bottom-3 left-3 flex gap-1.5">
                <button type="button" className={overlayButton} onClick={() => fileRef.current?.click()}><ImagePlus className="size-3.5" /> {t('overview.changeImage')}</button>
                <button type="button" className={overlayButton} aria-label={t('overview.removeCoverImage')} title={t('overview.removeCoverImage')} onClick={() => setCover(undefined, 'Remove cover image')}><X className="size-3.5" /></button>
              </div>
            )}
            {busy && <p role="status" className="absolute inset-x-0 top-0 bg-surface p-1 text-center text-xs">{t('overview.addingImage')}</p>}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => { void addCover(event.target.files?.[0]); event.target.value = ''; }} />
          </div>

          <div className="flex min-w-0 flex-col gap-3 p-5 @3xl:p-6">
            <header className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t('overview.projectType')}
                title={t('overview.projectTypeTitle')}
                value={project.projectType ?? 'fiction'}
                onChange={(event) => {
                  const type = PROJECT_TYPES.find((item) => item.id === event.target.value)?.id;
                  if (!type) return;
                  // Carry the sentence across, so switching type never appears to lose it.
                  const brief = isClientType(type) && project.brief?.keyMessage === undefined && headline
                    ? { brief: { ...project.brief, keyMessage: headline } }
                    : {};
                  runCommand(setProjectSectionCommand, { sections: { projectType: type, ...brief }, description: 'Change project type' }, { domain: 'project' });
                }}
                className="rounded-full border border-line-strong bg-field px-3 py-1 text-xs font-semibold text-ink"
              >
                {PROJECT_TYPES.map((type) => <option key={type.id} value={type.id}>{t(`projectType.${type.id}` as I18nKey)}</option>)}
              </select>
              <div role="toolbar" aria-label={t('overview.shareAndPrint')} className="ml-auto flex gap-1.5">
                <div ref={shareMenu} className="relative">
                  <button type="button" className={toolButton} aria-expanded={sharing} onClick={() => setSharing(!sharing)}>
                    <Share2 className="size-3.5" aria-hidden="true" /> {t('overview.share')}
                  </button>
                  {sharing && (
                    <div className="absolute right-0 top-full z-30 mt-1 w-80 max-w-[85vw] rounded-lg border border-line bg-surface p-3 shadow-xl">
                      <ShareActions />
                    </div>
                  )}
                </div>
                <button type="button" className={toolButton} onClick={() => openExportModal()}>
                  <Printer className="size-3.5" aria-hidden="true" /> {t('overview.print')}
                </button>
              </div>
            </header>

            <h2 className="sr-only">{project.title || t('overview.untitledProduction')}</h2>
            <input
              key={`title:${project.id}:${project.title}`}
              defaultValue={project.title}
              aria-label={t('overview.productionName')}
              placeholder={t('overview.nameYourProduction')}
              onBlur={(event) => saveDetail({ title: event.target.value.trim() || project.title }, project.title, event.target)}
              onKeyDown={commitOnEnter}
              className={`${inlineField} text-3xl font-bold tracking-tight`}
            />

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{headlineLabel}</span>
              <textarea
                key={`${project.id}:${headline}`}
                defaultValue={headline}
                rows={2}
                placeholder={client ? t('overview.keyMessagePlaceholder') : t('overview.loglinePlaceholder')}
                onBlur={(event) => saveHeadline(event.target.value)}
                className="-mx-2 mt-0.5 block max-h-40 w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-1 font-serif text-xl leading-snug text-ink field-sizing-content placeholder:italic placeholder:text-ink-muted hover:border-line focus:border-line-strong focus:bg-field"
              />
            </label>

            <div role="group" aria-label={t('overview.productionDetails')} className="grid grid-cols-2 gap-x-4 gap-y-2">
              {details.map((detail) => (
                <label key={detail.label} className="block min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{detail.label}</span>
                  <input
                    key={`${project.id}:${detail.value}`}
                    defaultValue={detail.value}
                    placeholder={t('overview.addPlaceholder')}
                    onBlur={(event) => { if (event.target.value !== detail.value) detail.save(event.target.value); }}
                    onKeyDown={commitOnEnter}
                    className={`${inlineField} text-sm font-semibold`}
                  />
                </label>
              ))}
            </div>

            <ul className="flex flex-wrap gap-2">
              {facts.map(([label, value, tab]) => (
                <li key={label}>
                  <button type="button" onClick={() => setActiveRightTab(tab)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-accent hover:bg-surface-hover">
                    <span className="font-bold tabular-nums">{value}</span> <span className="text-ink-muted">{label}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
              {next ? (
                <button type="button" onClick={() => setActiveRightTab(next.tab)} className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-accent-hover">
                  {t('overview.nextStepAction', { action: overviewStageAction(t, lang, next) })} <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              ) : (
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Check className="size-4 text-emerald-500" aria-hidden="true" />
                  {allDone ? t('overview.everyStageDone') : t('overview.nothingWaiting')}
                </p>
              )}
              <button type="button" onClick={() => setActiveRightTab('inspector')} className="flex items-center gap-2 rounded-xl border border-line-strong px-4 py-2.5 text-sm font-semibold hover:bg-surface-hover">
                <PencilRuler className="size-4 text-accent-ink" aria-hidden="true" /> {t('overview.openFloorPlan')}
              </button>
            </div>
          </div>
        </section>

        <section aria-label={t('overview.whereYouAre')}>
          <h3 className="mb-2 text-base font-semibold">{t('overview.whereYouAre')}</h3>
          <ol className="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-5">
            {overview.stages.map((stage, index) => {
              const Icon = stageIcons[stage.id];
              const isNext = stage.status === 'next';
              const done = stage.status === 'done';
              return (
                <li key={stage.id} aria-current={isNext ? 'step' : undefined} className="relative">
                  {/* The whole card is the button: one obvious thing to press per stage. */}
                  <button
                    type="button"
                    onClick={() => setActiveRightTab(stage.tab)}
                    className={`group flex size-full flex-col gap-2 rounded-2xl border bg-surface p-3.5 text-left hover:border-accent hover:shadow-md motion-safe:transition motion-safe:hover:-translate-y-0.5 ${isNext ? 'border-accent shadow-md ring-1 ring-accent' : 'border-line'}`}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${done ? 'bg-emerald-500 text-white' : isNext ? 'bg-accent text-white' : 'bg-surface-sunken text-ink-muted'}`}>
                        {done ? <Check className="size-4" aria-hidden="true" /> : index + 1}
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isNext ? 'text-accent-ink' : 'text-ink-muted'}`}>
                        {isNext ? t('overview.nextStep') : done ? t('overview.done') : t('overview.later')}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon className="size-4 text-accent-ink" aria-hidden="true" /> {stage.id === 'schedule' && client ? t('overview.stage.shootPlan') : t(STAGE_TITLE_KEYS[stage.id])}</span>
                    <span className="text-xs text-ink-muted">{overviewStageDetail(t, lang, stage)}</span>
                    <span role="progressbar" aria-label={t('overview.stageProgress', { title: stage.id === 'schedule' && client ? t('overview.stage.shootPlan') : t(STAGE_TITLE_KEYS[stage.id]) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(stage.progress * 100)} className="mt-auto block h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                      <span className={`block h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-accent'}`} style={{ width: `${stage.progress * 100}%` }} />
                    </span>
                    <span className="flex items-center gap-1 text-xs font-semibold text-accent-ink">
                      {overviewStageAction(t, lang, stage)} <ArrowRight className="size-3.5 motion-safe:transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </button>
                  {index < overview.stages.length - 1 && <ChevronRight aria-hidden="true" className="absolute -right-4 top-1/2 hidden size-4 -translate-y-1/2 text-ink-muted @5xl:block" />}
                </li>
              );
            })}
          </ol>
        </section>

        {frames.length > 0 && (
          <section aria-label={t('overview.storyboardFrames')}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">{t('workspace.storyboard')}</h3>
              <button type="button" className="text-xs font-semibold text-accent-ink hover:underline" onClick={() => setActiveRightTab('storyboard')}>{t('overview.openStoryboard')}</button>
            </div>
            <ul className="grid grid-cols-3 gap-3 @3xl:grid-cols-6">
              {frames.map((frame, index) => (
                <li key={frame.id} className={index > 2 ? 'hidden @3xl:block' : ''}>
                  <button type="button" onClick={() => setActiveRightTab('storyboard')} className="group block w-full text-left">
                    <span className="block aspect-video overflow-hidden rounded-xl border border-line bg-surface">
                      <ProjectImage imageRef={frame.image} alt={t('overview.frameForShot', { label: frame.label })} className="size-full object-cover motion-safe:transition-transform group-hover:scale-105" />
                    </span>
                    <span className="mt-1 block truncate text-[11px] text-ink-muted"><span className="font-semibold text-ink">{frame.label}</span> {frame.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ShootSummary overview={overview} client={client} onOpen={setActiveRightTab} />
      </div>
    </div>
  );
};
