import React, { useRef, useState } from 'react';
import { callSheetEmail } from '../../domain/reports/callSheetEmail';
import { castSidesForDay } from '../../domain/reports/castSides';
import { AlertTriangle, Building2, CalendarDays, CheckCircle2, FileArchive, FileText, ImagePlus, MapPin, Mail, Printer, Send } from 'lucide-react';
import { PdfExportButton } from '../common/PdfExportButton';
import { updateProductionDetailsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { loadLogoFile } from '../../utils/image';
import { createId } from '../../domain/ids';
import { personalCallsToIcs, shootingDaysToIcs, type ProductionDay } from '../../domain/scheduling';
import type { CallSheetData, StandingCallSheetField } from '../../domain/reports';
import { diffCallSheetSnapshots, parseIssuedCallSheet, resolveStandingCallSheet } from '../../domain/reports';
import { buildCallSheetPdfFilename, createCallSheetPdf } from '../../utils/pdf/callSheetPdf';
import { callSheetPdfInputFromData } from '../../utils/pdf/callSheetData';
import { StandingCallSheetEditor } from './StandingCallSheetEditor';
import { ScheduleFileImportButton } from './ScheduleFileImportButton';
import { CallSheetPrintView } from '../reports/CallSheetPrintView';
import { LocationMapCapture } from './LocationMapCapture';
import { DayShotProgress } from './DayShotProgress';
import { SetLocationLink } from '../locations/SetLocationLink';
import { ProjectImage } from '../common/ProjectImage';
import { bytesToBlob, downloadBlob, safeFileName } from '../../utils/download';
import { useLanguage } from '../../i18n/LanguageContext';
import { callSheetChangeFieldDisplay, callSheetChangeValueDisplay, daylightNoteDisplay } from './displayLabels';
import type { I18nKey } from '../../i18n/dictionary';

interface CallSheetWorkspaceProps {
  days: ProductionDay[];
  selectedDayId: string | null;
  onSelectDay: (dayId: string) => void;
  sheet: CallSheetData | null;
  updateDay: (dayId: string, updates: Partial<ProductionDay>) => void;
  onPrint: (day: ProductionDay, currentSheet?: CallSheetData) => void;
  /** Opens the production report for the selected day, at wrap. */
  onOpenReport?: () => void;
  isLight: boolean;
}

/**
 * Day fields that inherit from the production's standing content. Same order
 * and labels as the standing editor, so the two read as one setting seen from
 * two places rather than as two unrelated forms.
 */
const STANDING_DAY_FIELDS: Array<{
  key: StandingCallSheetField;
  labelKey: I18nKey;
  placeholderKey: I18nKey;
  rows: number;
}> = [
  { key: 'walkieChannels', labelKey: 'callsheet.walkieChannels', placeholderKey: 'callsheet.ch1ProductionCh2Camera', rows: 2 },
  { key: 'unitBase', labelKey: 'callsheet.unitBase', placeholderKey: 'callsheet.trucksCatering', rows: 2 },
  { key: 'parking', labelKey: 'callsheet.parkingAccess', placeholderKey: 'callsheet.parkingAndAccessNotes', rows: 2 },
  { key: 'nearestHospital', labelKey: 'callsheet.nearestHospital', placeholderKey: 'schedule.facilityAddressPhone', rows: 2 },
  { key: 'safetyNotes', labelKey: 'callsheet.safetyBulletin', placeholderKey: 'callsheet.hazardsPPEMedicEmergencyPlan', rows: 2 },
  { key: 'generalNotes', labelKey: 'callsheet.generalNotes', placeholderKey: 'callsheet.departmentNotesSpecialInstructions', rows: 3 },
];

export const CallSheetWorkspace: React.FC<CallSheetWorkspaceProps> = ({
  days,
  selectedDayId,
  onSelectDay,
  sheet,
  updateDay,
  onPrint,
  onOpenReport,
  isLight,
}) => {
  const { t, lang } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { notice } = useDialogs();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const selectedDay = days.find((day) => day.id === selectedDayId) ?? days[0];
  const fieldClass = `w-full min-h-9 rounded-md border px-2.5 py-2 text-[11px] outline-none focus:ring-2 focus:ring-cyan-500/25 ${
    'bg-field border-line-strong text-ink'
  }`;
  const people = project.people ?? [];
  const [emailNote, setEmailNote] = useState<string | null>(null);
  const [calendarPersonId, setCalendarPersonId] = useState('');
  const pickups = selectedDay?.callSheet?.pickups ?? [];

  /** Immutable pick-up-list mutations; each writes the whole day's call sheet. */
  const setPickups = (next: NonNullable<NonNullable<ProductionDay['callSheet']>['pickups']>) => {
    if (!selectedDay) return;
    updateDay(selectedDay.id, {
      callSheet: { ...(selectedDay.callSheet ?? {}), pickups: next },
    });
  };
  const addPickup = () => {
    // Performers are the people most often collected, so a new row starts on
    // the first cast member without a pick-up rather than on whoever is first
    // in the contact list.
    const collected = new Set(pickups.map((pickup) => pickup.personId));
    const first =
      people.find((person) => (person.kind === 'cast' || person.kind === 'talent') && !collected.has(person.id)) ??
      people.find((person) => !collected.has(person.id)) ??
      people[0];
    if (!first) return;
    setPickups([...pickups, { id: createId('pickup'), personId: first.id }]);
  };
  const patchPickup = (
    pickupId: string,
    updates: Partial<NonNullable<NonNullable<ProductionDay['callSheet']>['pickups']>[number]>,
  ) => setPickups(pickups.map((pickup) => (pickup.id === pickupId ? { ...pickup, ...updates } : pickup)));
  const removePickup = (pickupId: string) =>
    setPickups(pickups.filter((pickup) => pickup.id !== pickupId));

  /**
   * Individual call times. A person with no entry works to the general crew
   * call, so the list only holds the exceptions rather than a row per head.
   */
  const personCalls = selectedDay?.callSheet?.personCalls ?? [];
  const setPersonCalls = (
    next: NonNullable<NonNullable<ProductionDay['callSheet']>['personCalls']>,
  ) => {
    if (!selectedDay) return;
    updateDay(selectedDay.id, {
      callSheet: { ...(selectedDay.callSheet ?? {}), personCalls: next },
    });
  };
  const addPersonCall = () => {
    const uncalled = people.find((person) => !personCalls.some((call) => call.personId === person.id));
    const target = uncalled ?? people[0];
    if (!target) return;
    setPersonCalls([...personCalls, { id: createId('call'), personId: target.id }]);
  };
  const patchPersonCall = (
    callId: string,
    updates: Partial<NonNullable<NonNullable<ProductionDay['callSheet']>['personCalls']>[number]>,
  ) => setPersonCalls(personCalls.map((call) => (call.id === callId ? { ...call, ...updates } : call)));
  const removePersonCall = (callId: string) =>
    setPersonCalls(personCalls.filter((call) => call.id !== callId));

  const companyInfo = project.productionCompanyInfo ?? {};
  const patchCompanyInfo = (updates: Partial<typeof companyInfo>) =>
    runCommand(updateProductionDetailsCommand, { updates: { productionCompanyInfo: updates } });

  if (!selectedDay || !sheet) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-center">
        <div>
          <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center"><Printer className="w-5 h-5" /></div>
          <h3 className="font-bold">{t('callsheet.noShootingDaySelected')}</h3>
          <p className="mt-1 text-xs text-slate-500">{t('callsheet.createAProductionDayInTheStripboard')}</p>
        </div>
      </div>
    );
  }

  const patchCallSheet = (updates: NonNullable<ProductionDay['callSheet']>) => {
    const lifecycleOnly = Object.keys(updates).every((key) => key === 'status' || key === 'issues');
    updateDay(selectedDay.id, {
      callSheet: {
        ...selectedDay.callSheet,
        ...updates,
        ...(lifecycleOnly ? {} : { status: 'draft' as const }),
      },
    });
  };

  const issues = selectedDay.callSheet?.issues ?? [];
  const latestIssue = issues.at(-1);
  const latestSnapshot = latestIssue ? parseIssuedCallSheet(latestIssue.snapshotJson) : null;
  const changesSinceIssue = diffCallSheetSnapshots(latestSnapshot, sheet);
  // An issued snapshot is immutable. As soon as any derived source changes,
  // the live document becomes a draft again and must not keep wearing the old
  // revision number or issued timestamp.
  const liveSheet: CallSheetData = latestIssue && changesSinceIssue.length > 0
    ? { ...sheet, isDraft: true, revision: undefined, issuedAt: undefined }
    : sheet;

  const issueCurrentSheet = () => {
    const issuedAt = new Date().toISOString();
    const revision = Math.max(0, ...issues.map((issue) => issue.revision)) + 1;
    const issuedSheet: CallSheetData = {
      ...sheet,
      isDraft: false,
      revision,
      issuedAt,
    };
    const personIds = [...new Set([...sheet.cast, ...sheet.crew].flatMap((person) => person.id ? [person.id] : []))];
    updateDay(selectedDay.id, {
      callSheet: {
        ...selectedDay.callSheet,
        status: 'final',
        issues: [
          ...issues,
          {
            id: createId('call-sheet-issue'),
            revision,
            issuedAt,
            snapshotJson: JSON.stringify(issuedSheet),
            acknowledgements: personIds.map((personId) => ({ personId })),
          },
        ],
      },
    });
  };

  /** Direct PDF download (no print dialog). Issued snapshots render from the
   * frozen REV data, so the file can never drift from its revision. */
  const downloadSheetPdf = (data: CallSheetData) => {
    void (async () => {
      const bytes = await createCallSheetPdf(callSheetPdfInputFromData(data));
      downloadBlob(
        bytesToBlob(bytes, 'application/pdf'),
        buildCallSheetPdfFilename({
          productionTitle: project.title,
          dayName: selectedDay.name,
          ...(data.revision === undefined ? {} : { revision: data.revision }),
          ...(selectedDay.date && /^\d{4}-\d{2}-\d{2}$/.test(selectedDay.date) ? { date: selectedDay.date } : {}),
        }),
      );
    })();
  };

  /** Download the issued PDF and open a BCC email draft to everyone on the sheet. */
  const emailIssuedSheet = (data: CallSheetData) => {
    downloadSheetPdf(data);
    const email = callSheetEmail({
      productionTitle: project.title || 'Production',
      sheet: data,
      emailOf: (personId) => people.find((person) => person.id === personId)?.email,
    });
    setEmailNote(
      email.recipients.length === 0
        ? t('callsheet.nobodyOnThisSheetHasAnEmail')
        : t('callsheet.emailDraftForCountPeopleThePDF', { count: email.recipients.length }) + (email.missing.length ? t('callsheet.noAddressForNames', { names: email.missing.join(', ') }) : ''),
    );
    if (email.recipients.length > 0) window.location.href = email.href;
  };

  /**
   * One sides PDF per performer called today — the day's scenes they speak in,
   * their lines highlighted — zipped, to attach to the call sheet email.
   */
  const downloadCastSides = async () => {
    const entries = castSidesForDay(selectedDay.scheduleBlockIds, project.scheduleBlocks ?? [], {
      scriptScenes: project.scriptScenes,
      setups: project.setups,
      scriptLines: project.scriptLines ?? [],
      characters: project.characters ?? [],
      castAssignments: project.castAssignments,
      people,
    });
    if (entries.length === 0) {
      setEmailNote(t('callsheet.nobodyHasDialogueInTheScenesScheduled'));
      return;
    }
    const [{ createSidesPdf, sidesPdfScenesFromLines, buildSidesPdfFilename }, { zipPdfs }, { buildPdfFilename }] = await Promise.all([
      import('../../utils/pdf/sidesPdf'),
      import('../../utils/pdf/zip'),
      import('../../utils/pdf/filenames'),
    ]);
    const files: Record<string, Uint8Array> = {};
    for (const entry of entries) {
      const { scenes } = sidesPdfScenesFromLines(project.scriptLines ?? [], { sceneIds: entry.sceneIds, character: entry.character, skipOmitted: true });
      const who = entry.performer ? `${entry.performer} as ${entry.character}` : entry.character;
      files[buildSidesPdfFilename({ productionTitle: project.title, characterFilter: entry.character, ...(selectedDay.date ? { date: selectedDay.date } : {}) })] = await createSidesPdf({
        productionTitle: project.title || 'Production',
        subtitle: `${selectedDay.name}${selectedDay.date ? ` · ${selectedDay.date}` : ''} · ${who}`,
        scenes,
        characterFilter: entry.character,
        autoContd: project.screenplayLayout?.autoContd !== false,
      });
    }
    downloadBlob(bytesToBlob(zipPdfs(files), 'application/zip'), buildPdfFilename({ production: project.title, document: 'sides', qualifier: selectedDay.name, ...(selectedDay.date ? { date: selectedDay.date } : {}) }).replace(/\.pdf$/, '.zip'));
    setEmailNote(t('callsheet.sidesForCountPerformersDownloadedAsOne', { count: entries.length, names: entries.map((entry) => entry.character).join(', ') }));
  };

  const toggleAcknowledgement = (personId: string) => {
    if (!latestIssue) return;
    const nextIssues = issues.map((issue) =>
      issue.id !== latestIssue.id
        ? issue
        : {
            ...issue,
            acknowledgements: issue.acknowledgements.map((acknowledgement) =>
              acknowledgement.personId === personId
                ? {
                    ...acknowledgement,
                    confirmedAt: acknowledgement.confirmedAt ? undefined : new Date().toISOString(),
                  }
                : acknowledgement,
            ),
          },
    );
    updateDay(selectedDay.id, {
      callSheet: { ...selectedDay.callSheet, issues: nextIssues },
    });
  };

  const downloadCalendar = (contents: string, suffix: string) => {
    downloadBlob(
      new Blob([contents], { type: 'text/calendar;charset=utf-8' }),
      `${safeFileName(project.title, 'production').toLowerCase()}_${suffix}.ics`,
    );
  };

  // What this day actually shows for each inheritable field, and where it came
  // from — the editor labels it so overriding is a visible decision.
  const standing = resolveStandingCallSheet(project.standingCallSheet, selectedDay.callSheet);

  return (
    <div className="h-full min-h-0 flex overflow-hidden">
      <aside className={`w-44 shrink-0 border-r overflow-y-auto bg-surface-sunken border-line`}>
        <div className="px-3 py-3 border-b border-inherit">
          <div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">{t('callsheet.callSheets')}</div>
          <div className="mt-0.5 text-sm font-black">{t('script.shootDays2')}</div>
          <ScheduleFileImportButton className="mt-2 border border-line-strong" />
        </div>
        <div className="p-2 space-y-1">
          {days.map((day, index) => {
            const active = day.id === selectedDay.id;
            const ready = Boolean(day.date && day.crewCall && day.callSheet?.nearestHospital && day.scheduleBlockIds.length);
            return (
              <button key={day.id} onClick={() => onSelectDay(day.id)} aria-pressed={active} className={`w-full rounded-lg px-2.5 py-2.5 text-left border transition-colors ${active ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950' : 'bg-surface border-line hover:border-slate-400 dark:hover:border-slate-600'}`}>
                <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-black uppercase tracking-wider">{t('schedule.day')} {index + 1}</span>{ready ? <CheckCircle2 className="w-3.5 h-3.5 text-ok" /> : <AlertTriangle className="w-3.5 h-3.5 text-warn" />}</div>
                <div className="mt-1 text-[11px] font-bold truncate">{day.name}</div>
                <div className={`mt-0.5 text-[10px] font-mono ${active ? 'opacity-70' : 'text-slate-500'}`}>{day.date || t('callsheet.dateNotSet')}</div>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar">
        <div className="min-w-[670px] grid grid-cols-[230px_1fr] min-h-full">
          <section className={`border-r p-3 space-y-3 overflow-y-auto custom-scrollbar bg-surface border-line`}>
            {/* Company identity — canonical project fields, edited where they are used. */}
            <div className="space-y-2">
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-cyan-700 dark:text-cyan-400 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> {t('callsheet.productionCompany')}
              </div>
              <input
                value={project.productionCompany ?? ''}
                onChange={(event) => runCommand(updateProductionDetailsCommand, { updates: { productionCompany: event.target.value } })}
                placeholder={t('callsheet.companyName')}
                aria-label={t('callsheet.productionCompanyName')}
                className={fieldClass}
              />
              <div className="flex items-center gap-2">
                <div className={`w-14 h-10 rounded-md border flex items-center justify-center overflow-hidden flex-shrink-0 bg-field border-line-strong`}>
                  {project.logo ? (
                    <ProjectImage imageRef={project.logo} alt={t('callsheet.productionLogo')} className="max-w-full max-h-full object-contain" />
                  ) : (
                    <ImagePlus className="w-4 h-4 opacity-40" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        loadLogoFile(file)
                          .then(({ ref, name }) => runCommand(updateProductionDetailsCommand, { updates: { logo: ref, logoName: name } }))
                          .catch(() => { void notice({ title: t('callsheet.logoUnreadable'), message: t('callsheet.couldNotLoadThatImageAsA') }); });
                      }
                      event.target.value = '';
                    }}
                  />
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold border-line-strong hover:bg-surface-hover`}
                    >
                      {project.logo ? t('callsheet.replaceLogo') : t('callsheet.uploadLogo')}
                    </button>
                    {project.logo && (
                      <button
                        onClick={() => runCommand(updateProductionDetailsCommand, { updates: { logo: undefined, logoName: undefined } })}
                        className="px-2 py-1 rounded-lg border border-rose-500/50 text-rose-500 text-[10px] font-bold"
                      >
                        {t('script.remove')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <input
                value={companyInfo.address ?? ''}
                onChange={(event) => patchCompanyInfo({ address: event.target.value || undefined })}
                placeholder={t('callsheet.companyAddress')}
                aria-label={t('callsheet.companyAddress')}
                className={fieldClass}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={companyInfo.phone ?? ''}
                  onChange={(event) => patchCompanyInfo({ phone: event.target.value || undefined })}
                  placeholder={t('callsheet.phone')}
                  aria-label={t('callsheet.companyPhone')}
                  className={fieldClass}
                />
                <input
                  value={companyInfo.email ?? ''}
                  onChange={(event) => patchCompanyInfo({ email: event.target.value || undefined })}
                  placeholder={t('callsheet.email')}
                  aria-label={t('callsheet.companyEmail')}
                  className={fieldClass}
                />
              </div>
              <input
                value={companyInfo.website ?? ''}
                onChange={(event) => patchCompanyInfo({ website: event.target.value || undefined })}
                placeholder={t('callsheet.website')}
                aria-label={t('callsheet.companyWebsite')}
                className={fieldClass}
              />
            </div>

            <div className={`border-t border-line`} />
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-cyan-700 dark:text-cyan-400">{t('callsheet.daySetup')}</div>
              <h3 className="text-sm font-black mt-0.5">{selectedDay.name}</h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold uppercase text-slate-500">{t('script.date')}<input type="date" value={selectedDay.date ?? ''} onChange={(event) => updateDay(selectedDay.id, { date: event.target.value || undefined })} className={`${fieldClass} mt-1`} /></label>
              <label className="text-[10px] font-bold uppercase text-slate-500">{t('callsheet.type')}<select value={selectedDay.callSheet?.type ?? 'shoot'} onChange={(event) => patchCallSheet({ type: event.target.value as NonNullable<ProductionDay['callSheet']>['type'] })} className={`${fieldClass} mt-1`}><option value="shoot">{t('schedule.shoot')}</option><option value="rehearsal">{t('callsheet.rehearsal')}</option><option value="scout">{t('callsheet.scout')}</option><option value="event">{t('callsheet.event')}</option></select></label>
              <label className="text-[10px] font-bold uppercase text-slate-500">{t('callsheet.crewCall')}<input value={selectedDay.crewCall ?? ''} onChange={(event) => updateDay(selectedDay.id, { crewCall: event.target.value || undefined })} placeholder="07:00" className={`${fieldClass} mt-1 font-mono`} /></label>
              <label className="text-[10px] font-bold uppercase text-slate-500">{t('schedule.wrap')}<input value={selectedDay.plannedWrap ?? ''} onChange={(event) => updateDay(selectedDay.id, { plannedWrap: event.target.value || undefined })} placeholder="18:30" className={`${fieldClass} mt-1 font-mono`} /></label>
            </div>
            {/* Sunrise / sunset are calculated from the day's location pin.
                These two fields exist for the times a production works to
                instead — its own published figures, or a time adjusted for a
                ridge or a building line. Blank = use the calculation, so the
                placeholder shows what that is (rule 37). */}
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold uppercase text-slate-500">
                {t('callsheet.sunrise')}
                <input
                  value={selectedDay.callSheet?.sunriseOverride ?? ''}
                  onChange={(event) => patchCallSheet({ sunriseOverride: event.target.value || undefined })}
                  placeholder={sheet.daylight.sunriseOrigin === 'derived' ? sheet.daylight.sunrise : t('callsheet.noLocationPin')}
                  className={`${fieldClass} mt-1 font-mono`}
                />
              </label>
              <label className="text-[10px] font-bold uppercase text-slate-500">
                {t('callsheet.sunset')}
                <input
                  value={selectedDay.callSheet?.sunsetOverride ?? ''}
                  onChange={(event) => patchCallSheet({ sunsetOverride: event.target.value || undefined })}
                  placeholder={sheet.daylight.sunsetOrigin === 'derived' ? sheet.daylight.sunset : t('callsheet.noLocationPin')}
                  className={`${fieldClass} mt-1 font-mono`}
                />
              </label>
            </div>
            {sheet.daylight.note && (
              <p className="text-[10px] text-amber-600">{daylightNoteDisplay(t, sheet.daylight.note)}</p>
            )}
            <label className="text-[10px] font-bold uppercase text-slate-500 block">{t('callsheet.weather')}<textarea rows={2} value={selectedDay.callSheet?.weatherSummary ?? ''} onChange={(event) => patchCallSheet({ weatherSummary: event.target.value || undefined })} placeholder={t('callsheet.forecastTemperatureWind')} className={`${fieldClass} mt-1 resize-none`} /></label>
            {/* These fields inherit from the production's standing content.
                Blank means "inherit", and the placeholder shows what that is,
                so overriding is a visible decision rather than an accident. */}
            {STANDING_DAY_FIELDS.map((field) => (
              <label key={field.key} className="text-[10px] font-bold uppercase text-slate-500 block">
                <span className="flex items-center gap-1.5">
                  {t(field.labelKey)}
                  {standing[field.key].origin === 'production' && (
                    <span className="text-[10px] font-semibold normal-case text-cyan-700 dark:text-cyan-400">
                      {t('callsheet.fromProduction')}
                    </span>
                  )}
                  {standing[field.key].origin === 'day' && (
                    <span className="text-[10px] font-semibold normal-case text-amber-600">
                      {t('callsheet.overriddenHere')}
                    </span>
                  )}
                </span>
                <textarea
                  rows={field.rows}
                  value={selectedDay.callSheet?.[field.key] ?? ''}
                  onChange={(event) => patchCallSheet({ [field.key]: event.target.value || undefined })}
                  placeholder={
                    standing[field.key].origin === 'production'
                      ? standing[field.key].value
                      : t(field.placeholderKey)
                  }
                  className={`${fieldClass} mt-1 resize-none`}
                />
              </label>
            ))}

            {/* Draft is the default, so this toggle records the decision to
                issue rather than the decision to hold. */}
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500">
              <input
                type="checkbox"
                checked={(selectedDay.callSheet?.status ?? 'draft') === 'draft'}
                onChange={(event) => patchCallSheet({ status: event.target.checked ? 'draft' : 'final' })}
                className="accent-rose-600"
              />
              {t('callsheet.draftWatermarkTheSheet')}
            </label>

            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500">
              <input
                type="checkbox"
                checked={selectedDay.callSheet?.hideCastContacts !== true}
                onChange={(event) => patchCallSheet({ hideCastContacts: !event.target.checked })}
                className="accent-cyan-600"
              />
              {t('callsheet.includeCastContactNumbers')}
            </label>

            {/* Where the day shoots, and whether the sheet can print an
                address for it. A set that came straight from a scene heading
                has none until it is linked to a project location — which is
                offered here, on the sheet that needs it, not on a report page. */}
            <div className={`rounded-lg border p-2 space-y-1.5 border-line bg-surface-sunken`}>
              <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1"><MapPin className="w-3 h-3" /> {t('callsheet.locationsOnThisSheet')}</div>
              {sheet.locations.length === 0 && <p className="text-[10px] text-amber-600">{t('callsheet.nothingScheduledNamesALocationYetScenes')}</p>}
              {sheet.locations.map((location, index) => (
                <div key={index} className="text-[10px] flex items-center gap-1.5 flex-wrap">
                  <b className="truncate">{location.name}</b>
                  {location.address && <span className="text-slate-500 truncate">{location.address}</span>}
                  {/* Always offered, linked or not: a wrong link is changed here
                      by picking another location, or undone with Unlink. */}
                  <SetLocationLink setName={location.setName ?? location.name} isLight={isLight} />
                </div>
              ))}
            </div>

            <LocationMapCapture
              day={selectedDay}
              locations={sheet.locations}
              patchCallSheet={patchCallSheet}
              isLight={isLight}
            />

            {/* The production-level values every day above inherits. Edited in
                the same column so the relationship is visible, rather than on a
                settings page nobody connects to the fields it feeds. */}
            <details className={`rounded-lg border p-2 border-line bg-surface-sunken`}>
              <summary className="text-[10px] font-bold uppercase text-slate-500 cursor-pointer">
                {t('callsheet.productionStandingContent')}
              </summary>
              <div className="mt-2">
                <StandingCallSheetEditor fieldClass={fieldClass} />
              </div>
            </details>

            {/* Individual calls. Only the exceptions are listed: everyone else
                works to the general crew call at the top of the sheet. */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                {t('callsheet.individualCallTimes')}
              </span>
              {personCalls.map((call) => (
                <div key={call.id} className="flex items-center gap-1.5">
                  <input
                    value={call.time ?? ''}
                    onChange={(event) => patchPersonCall(call.id, { time: event.target.value || undefined })}
                    placeholder="07:30"
                    aria-label={t('callsheet.callTime')}
                    className={`${fieldClass} !w-16 font-mono`}
                  />
                  <select
                    value={call.personId}
                    onChange={(event) => patchPersonCall(call.id, { personId: event.target.value })}
                    aria-label={t('callsheet.personCalled')}
                    className={`${fieldClass} !w-auto flex-1 min-w-0`}
                  >
                    {people.some((person) => person.id === call.personId) ? null : (
                      <option value={call.personId}>{t('callsheet.contactRemoved')}</option>
                    )}
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>{person.displayName}</option>
                    ))}
                  </select>
                  <input
                    value={call.note ?? ''}
                    onChange={(event) => patchPersonCall(call.id, { note: event.target.value || undefined })}
                    placeholder={t('schedule.makeUp')}
                    aria-label={t('callsheet.whatTheCallIsFor')}
                    className={`${fieldClass} !w-auto flex-1 min-w-0`}
                  />
                  <button
                    onClick={() => removePersonCall(call.id)}
                    title={t('callsheet.removeIndividualCall')}
                    aria-label={t('callsheet.removeIndividualCall')}
                    className="h-9 w-9 shrink-0 rounded-md text-slate-400 hover:text-rose-500"
                  >
                    x
                  </button>
                </div>
              ))}
              {people.length === 0 ? (
                <p className="text-[10px] text-warn">
                  {t('callsheet.addCrewAndCastOnTheCrew')}
                </p>
              ) : (
                <p className="text-[10px] text-slate-500">
                  {t('callsheet.anyoneNotListedWorksToTheGeneral')}
                </p>
              )}
              <button
                onClick={addPersonCall}
                disabled={people.length === 0}
                title={people.length === 0 ? t('callsheet.addPeopleOnTheCrewTabFirst') : t('callsheet.addAnIndividualCall')}
                className={`h-9 px-3 rounded-md border text-[11px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed border-line-strong hover:bg-surface-hover`}
              >
                {people.length === 0 ? t('callsheet.addCrewFirstToSetCalls') : t('callsheet.addIndividualCall')}
              </button>
            </div>

            {/* Transport: general arrangements plus a per-person pick-up list.
                Rows reference contacts, so the printed sheet can show their
                phone number without a second copy of it. */}
            <label className="text-[10px] font-bold uppercase text-slate-500 block">{t('callsheet.transportPickUps')}<textarea rows={2} value={selectedDay.callSheet?.pickupNotes ?? ''} onChange={(event) => patchCallSheet({ pickupNotes: event.target.value || undefined })} placeholder={t('callsheet.shuttleFromTheHotel0615Driver')} className={`${fieldClass} mt-1 resize-none`} /></label>
            <div className="space-y-1.5">
              {pickups.map((pickup) => (
                <div key={pickup.id} className="flex items-center gap-1.5">
                  <input
                    value={pickup.time ?? ''}
                    onChange={(event) => patchPickup(pickup.id, { time: event.target.value || undefined })}
                    placeholder="06:15"
                    aria-label={t('callsheet.pickUpTime')}
                    className={`${fieldClass} !w-16 font-mono`}
                  />
                  <select
                    value={pickup.personId}
                    onChange={(event) => patchPickup(pickup.id, { personId: event.target.value })}
                    aria-label={t('callsheet.personPickedUp')}
                    className={`${fieldClass} !w-auto flex-1 min-w-0`}
                  >
                    {people.some((person) => person.id === pickup.personId) ? null : (
                      <option value={pickup.personId}>{t('callsheet.contactRemoved')}</option>
                    )}
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>{person.displayName}</option>
                    ))}
                  </select>
                  <input
                    value={pickup.location ?? ''}
                    onChange={(event) => patchPickup(pickup.id, { location: event.target.value || undefined })}
                    placeholder={t('callsheet.hotelLobby')}
                    aria-label={t('callsheet.pickUpLocation')}
                    className={`${fieldClass} !w-auto flex-1 min-w-0`}
                  />
                  <button
                    onClick={() => removePickup(pickup.id)}
                    title={t('callsheet.removePickUp')}
                    aria-label={t('callsheet.removePickUpForPerson', { person: pickup.personId })}
                    className="h-9 w-9 shrink-0 rounded-md text-slate-400 hover:text-rose-500"
                  >
                    ×
                  </button>
                </div>
              ))}
              {/* A pick-up row has to name somebody, so with no crew there is
                  nothing to add. Say so on the button itself — a disabled
                  control that silently ignores the click explains nothing. */}
              {people.length === 0 && (
                <p className="text-[10px] text-warn">
                  {t('callsheet.addCrewAndCastOnTheCrew2')}
                </p>
              )}
              <button
                onClick={addPickup}
                disabled={people.length === 0}
                title={people.length === 0 ? t('callsheet.addPeopleOnTheCrewTabFirst') : t('callsheet.addAPickUpRow')}
                className={`h-9 px-3 rounded-md border text-[11px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed border-line-strong hover:bg-surface-hover`}
              >
                {people.length === 0 ? t('callsheet.addCrewFirstToAddPickUps') : t('callsheet.addPickUp')}
              </button>
            </div>
          </section>

          <section className={`p-4 bg-slate-200/60 dark:bg-slate-950`}>
            <div className="flex items-center justify-between mb-3 gap-3">
              <div><div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">{t('callsheet.liveDocumentPreview')}</div><div className="text-xs font-bold">{sheet.warnings.length ? t('callsheet.countReadinessWarnings', { count: sheet.warnings.length }) : changesSinceIssue.length ? t('callsheet.draftChangedSinceRevRevision', { revision: latestIssue?.revision ?? '' }) : latestIssue ? t('callsheet.issuedRevisionRevision', { revision: latestIssue.revision }) : t('callsheet.readyToIssue')}</div></div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadCalendar(shootingDaysToIcs(days, project.title), 'shooting-days')}
                  title={t('callsheet.downloadAllDatedShootingDaysAsAn')}
                  className={`h-9 px-2.5 rounded-lg border text-[11px] font-black flex items-center gap-1.5 bg-surface border-line-strong hover:bg-surface-hover`}
                >
                  <CalendarDays className="w-3.5 h-3.5" /> .ics
                </button>
                <button
                  onClick={issueCurrentSheet}
                  disabled={sheet.warnings.length > 0}
                  title={sheet.warnings.length ? t('callsheet.resolveReadinessWarningsBeforeIssuing') : t('callsheet.freezeAndIssueANewRevision')}
                  className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-black flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> {t('callsheet.issue')} {t('callsheet.revRevision', { revision: latestIssue ? latestIssue.revision + 1 : 1 })}
                </button>
                <PdfExportButton onClick={() => onPrint(selectedDay, liveSheet)} title={t('callsheet.downloadThisCallSheetAsAPDF')} className="!h-9 !w-9 !border-sky-600 !bg-sky-700 !text-white hover:!bg-sky-500" />
                <button
                  onClick={() => downloadSheetPdf(liveSheet)}
                  title={t('callsheet.downloadTheLiveSheetAsPDFNo')}
                  className="h-9 px-3 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-[11px] font-black flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" /> PDF
                </button>
              </div>
            </div>

            <DayShotProgress day={selectedDay} onOpenReport={onOpenReport} />

            {people.length > 0 && (
              <div className={`mb-3 rounded-lg border p-2 flex items-center gap-2 bg-surface border-line-strong`}>
                <span className="text-[10px] font-bold uppercase text-slate-500">{t('callsheet.personalCallCalendar')}</span>
                <select aria-label={t('callsheet.personalCallCalendarFor')} value={calendarPersonId} onChange={(event) => setCalendarPersonId(event.target.value)} className={`${fieldClass} py-1.5 flex-1`}>
                  <option value="">{t('callsheet.chooseCrewOrCast')}</option>
                  {people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}
                </select>
                <button
                  disabled={!calendarPersonId}
                  onClick={() => {
                    const person = people.find((candidate) => candidate.id === calendarPersonId);
                    if (person) {
                      downloadCalendar(
                        personalCallsToIcs(days, project.title, person.id, person.displayName),
                        safeFileName(person.displayName, 'call-times').toLowerCase(),
                      );
                    }
                  }}
                  className="h-8 px-2.5 rounded-lg bg-accent text-white text-[10px] font-bold disabled:opacity-40"
                >
                  {t('callsheet.downloadIcs')}
                </button>
              </div>
            )}

            {latestIssue && (
              <div className={`mb-3 rounded-xl border p-3 text-[10px] bg-surface border-line-strong`}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="uppercase tracking-wide">{t('callsheet.revRevision', { revision: latestIssue.revision })} · {new Date(latestIssue.issuedAt).toLocaleString(lang === 'zh' ? 'zh-CN' : lang === 'de' ? 'de' : undefined)}</strong>
                  <div className="flex items-center gap-2">
                    <span className={changesSinceIssue.length ? 'text-warn' : 'text-ok'}>
                      {changesSinceIssue.length ? t('callsheet.countChangeSSinceIssue', { count: changesSinceIssue.length }) : t('callsheet.currentDocumentMatchesIssue')}
                    </span>
                    {latestSnapshot && (
                      <>
                        <button
                          onClick={() => onPrint(selectedDay, latestSnapshot)}
                          title={t('callsheet.printTheImmutableIssuedRevRevision', { revision: latestIssue.revision })}
                          className={`h-7 px-2 rounded-md border font-bold flex items-center gap-1 border-line-strong hover:bg-surface-hover`}
                        >
                          <Printer className="w-3 h-3" /> {t('callsheet.printIssuedRev')} {latestIssue.revision}
                        </button>
                        <button
                          onClick={() => downloadSheetPdf(latestSnapshot)}
                          title={t('callsheet.downloadTheImmutableIssuedRevRevisionAs', { revision: latestIssue.revision })}
                          className={`h-7 px-2 rounded-md border font-bold flex items-center gap-1 border-line-strong hover:bg-surface-hover`}
                        >
                          <FileText className="w-3 h-3" /> {t('callsheet.pdfRev')} {latestIssue.revision}
                        </button>
                        <button
                          onClick={() => emailIssuedSheet(latestSnapshot)}
                          title={t('callsheet.downloadTheIssuedPDFAndOpenAn')}
                          className={`h-7 px-2 rounded-md font-bold flex items-center gap-1 bg-accent hover:bg-accent-hover text-white`}
                        >
                          <Mail className="w-3 h-3" /> {t('callsheet.emailCrewCast')}
                        </button>
                        <button
                          onClick={() => { void downloadCastSides(); }}
                          title={t('callsheet.oneSidesPDFPerPerformerWithDialogue')}
                          className={`h-7 px-2 rounded-md font-bold flex items-center gap-1 border border-line-strong hover:bg-surface-hover`}
                        >
                          <FileArchive className="w-3 h-3" /> {t('callsheet.castSides')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {emailNote && <p className="mt-2 text-ink-soft">{emailNote}</p>}
                {changesSinceIssue.length > 0 && (
                  <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                    {changesSinceIssue.map((change) => (
                      <li key={change.field}><b>{callSheetChangeFieldDisplay(t, change.field)}:</b> {callSheetChangeValueDisplay(t, change.field, change.before)} → {callSheetChangeValueDisplay(t, change.field, change.after)}</li>
                    ))}
                  </ul>
                )}
                {latestIssue.acknowledgements.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-inherit">
                    <div className="font-bold uppercase tracking-wide mb-1.5">
                      {t('callsheet.confirmationsConfirmedOfTotal', { confirmed: latestIssue.acknowledgements.filter((entry) => entry.confirmedAt).length, total: latestIssue.acknowledgements.length })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {latestIssue.acknowledgements.map((acknowledgement) => {
                        const person = people.find((candidate) => candidate.id === acknowledgement.personId);
                        return (
                          <button
                            key={acknowledgement.personId}
                            onClick={() => toggleAcknowledgement(acknowledgement.personId)}
                            className={`px-2 py-1 rounded-full border flex items-center gap-1 ${acknowledgement.confirmedAt ? 'border-emerald-500 text-emerald-600' : 'border-line-strong'}`}
                          >
                            <CheckCircle2 className="w-3 h-3" /> {person?.displayName ?? t('callsheet.removedPerson')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* The real printed sheet, not a second rendering of it.
                Maintaining a separate preview meant every block added to the
                printout had to be added here too, and three were missed —
                walkie channels, unit base and pick-ups were reported as "not
                getting added to the call sheet" when they had been on the
                printout all along, and the heads-of-department block had the
                same gap. `CallSheetPrintView` carries its own styles, so it
                renders on screen exactly as it prints. */}
            <article className="mx-auto bg-white text-slate-950 shadow-xl border border-slate-300 min-h-[720px] p-6">
              <CallSheetPrintView sheet={liveSheet} />
            </article>
          </section>
        </div>
      </div>
    </div>
  );
};
