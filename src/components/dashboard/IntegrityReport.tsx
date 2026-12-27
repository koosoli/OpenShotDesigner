import React from 'react';
import { AlertTriangle, CheckCircle2, Database, X, XCircle } from 'lucide-react';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { IntegrityReport as IntegrityReportData } from '../../domain/integrityReport';
import type { ValidationIssue } from '../../domain/validation';
import type { I18nKey } from '../../i18n/dictionary';
type Translate = ReturnType<typeof useLanguage>['t'];

/** English noun fragments inside domain validation templates. */
const FRAGMENT_KEYS: Record<string, I18nKey> = {
  element: 'shell.integrity.frag.element', shot: 'shell.integrity.frag.shot',
  'script line': 'shell.integrity.frag.scriptLine', 'AV row': 'shell.integrity.frag.avRow',
  setup: 'shell.integrity.frag.setup', project: 'shell.integrity.frag.project',
  camera: 'shell.integrity.frag.camera', actor: 'shell.integrity.frag.actor',
  'script character': 'shell.integrity.frag.scriptCharacter',
  'calendar event': 'shell.integrity.frag.calendarEvent',
  'production calendar event': 'shell.integrity.frag.productionCalendarEvent',
  take: 'shell.integrity.frag.take', 'shooting day': 'shell.integrity.frag.shootingDay',
  'schedule block': 'shell.integrity.frag.scheduleBlock', person: 'shell.integrity.frag.person',
  'cast assignment': 'shell.integrity.frag.castAssignment', character: 'shell.integrity.frag.character',
  scene: 'shell.integrity.frag.scene', 'run-of-show cue': 'shell.integrity.frag.cue',
  'run-of-show segment': 'shell.integrity.frag.segment', equipment: 'shell.integrity.frag.equipment',
  'connection device': 'shell.integrity.frag.connectionDevice',
  Shot: 'shell.integrity.frag.shotSubject', Camera: 'shell.integrity.frag.cameraSubject',
  'Script mark': 'shell.integrity.frag.scriptMarkSubject', Equipment: 'shell.integrity.frag.equipmentSubject',
  Actor: 'shell.integrity.frag.actorSubject', Day: 'shell.integrity.frag.daySubject',
  'Calendar event': 'shell.integrity.frag.calendarEventSubject',
  'Cast assignment': 'shell.integrity.frag.castAssignmentSubject',
};

const INTEGRITY_FIXED: Record<string, I18nKey> = {
  'Screenplay nesting limit exceeded.': 'shell.integrity.nestingLimit',
  'Invalid screenplay text.': 'shell.integrity.invalidScriptText',
  'A production document contains invalid formatting.': 'shell.integrity.invalidDocuments',
  'The production folder contains an invalid section or setting.': 'shell.integrity.invalidFolder',
};

/**
 * Domain validation messages, rebuilt for display only. Anchored patterns
 * capture ids/names (user-entered names pass through verbatim) and known
 * noun fragments are localised; anything unmatched — e.g. connection-diagram
 * detail messages — falls back to the original English string.
 */
const localiseIntegrityMessage = (t: Translate, lang: string, message: string): string => {
  if (lang !== 'zh') return message;
  const fixed = INTEGRITY_FIXED[message];
  if (fixed) return t(fixed);
  const frag = (text: string) => (FRAGMENT_KEYS[text] ? t(FRAGMENT_KEYS[text]) : text);
  let m: RegExpMatchArray | null;
  if ((m = message.match(/^Duplicate (.+?) id "([^"]*)" in (setup|project) "([^"]*)"\.$/)))
    return t('shell.integrity.duplicateIn', { what: frag(m[1]), id: m[2], where: frag(m[3]), name: m[4] });
  if ((m = message.match(/^Duplicate (.+?) id "([^"]*)"\.$/)))
    return t('shell.integrity.duplicate', { what: frag(m[1]), id: m[2] });
  if ((m = message.match(/^"([^"]*)" looks at missing element "([^"]*)"\.$/)))
    return t('shell.integrity.looksAtMissing', { name: m[1], id: m[2] });
  if ((m = message.match(/^Script mark "([^"]*)" starts at missing line "([^"]*)"\.$/)))
    return t('shell.integrity.scriptMarkStarts', { name: m[1], id: m[2] });
  if ((m = message.match(/^Script mark "([^"]*)" ends at missing line "([^"]*)"\.$/)))
    return t('shell.integrity.scriptMarkEnds', { name: m[1], id: m[2] });
  if ((m = message.match(/^AV row "([^"]*)" links to missing shot "([^"]*)"\.$/)))
    return t('shell.integrity.avRowLinks', { name: m[1], id: m[2] });
  if ((m = message.match(/^Storyboard order in setup "([^"]*)" references missing shot "([^"]*)"\.$/)))
    return t('shell.integrity.storyboardOrder', { name: m[1], id: m[2] });
  if ((m = message.match(/^Project "([^"]*)" points at missing active setup "([^"]*)"\.$/)))
    return t('shell.integrity.missingActiveSetup', { name: m[1], id: m[2] });
  if ((m = message.match(/^Script line (.+?) links to missing shot "([^"]*)"\.$/)))
    return t('shell.integrity.scriptLineLinks', { number: m[1], id: m[2] });
  if ((m = message.match(/^Calendar event "([^"]*)" ends before it starts\.$/)))
    return t('shell.integrity.calendarRange', { name: m[1] });
  if ((m = message.match(/^Take (.+?) references missing (.+?) "([^"]*)"\.$/)))
    return t('shell.integrity.takeMissing', { number: m[1], what: frag(m[2]), id: m[3] });
  if ((m = message.match(/^Day "([^"]*)" pick-up references missing person "([^"]*)"\.$/)))
    return t('shell.integrity.dayPickupMissingPerson', { name: m[1], id: m[2] });
  if ((m = message.match(/^Day "([^"]*)" call time references missing person "([^"]*)"\.$/)))
    return t('shell.integrity.dayCallMissingPerson', { name: m[1], id: m[2] });
  if ((m = message.match(/^Day "([^"]*)" revision (.+?) acknowledgement references missing person "([^"]*)"\.$/)))
    return t('shell.integrity.dayRevisionMissingPerson', { name: m[1], revision: m[2], id: m[3] });
  if ((m = message.match(/^Day "([^"]*)" references missing schedule block "([^"]*)"\.$/)))
    return t('shell.integrity.dayMissingBlock', { name: m[1], id: m[2] });
  if ((m = message.match(/^Schedule block references missing (.+?) "([^"]*)"\.$/)))
    return t('shell.integrity.scheduleBlockMissing', { what: frag(m[1]), id: m[2] });
  if ((m = message.match(/^Review note references missing (.+?) "([^"]*)"\.$/)))
    return t('shell.integrity.reviewMissing', { kind: m[1], id: m[2] });
  if ((m = message.match(/^Media field (.+?) holds neither an asset reference nor inline image data\.$/)))
    return t('shell.integrity.malformedAsset', { path: m[1] });
  if ((m = message.match(/^(.+?) "([^"]*)" references missing (.+?) "([^"]*)"\.$/)))
    return t('shell.integrity.referencesMissing', { subject: frag(m[1]), name: m[2], what: frag(m[3]), id: m[4] });
  if ((m = message.match(/^(.+?) references missing (.+?) "([^"]*)"\.$/)))
    return t('shell.integrity.referencesMissingPlain', { subject: frag(m[1]), what: frag(m[2]), id: m[3] });
  return message;
};


interface IntegrityReportProps {
  report: IntegrityReportData;
  onClose?: () => void;
  onSelectIssue?: (issue: ValidationIssue) => void;
}

const IssueRow: React.FC<{
  issue: ValidationIssue;
  isLight: boolean;
  onSelectIssue?: (issue: ValidationIssue) => void;
}> = ({ issue, isLight: _isLight, onSelectIssue }) => {
  const { t, lang } = useLanguage();
  const body = (
    <>
      <span className="block text-[10px] font-mono font-bold opacity-60">{issue.code}</span>
      <span className="block text-xs mt-0.5">{localiseIntegrityMessage(t, lang, issue.message)}</span>
    </>
  );
  const style = `w-full rounded-xl border p-3 text-left ${
    'border-line'
  }`;
  return onSelectIssue ? (
    <button type="button" onClick={() => onSelectIssue(issue)} className={`${style} hover:bg-surface-hover`}>
      {body}
    </button>
  ) : (
    <div className={style}>{body}</div>
  );
};

/**
 * Presentational integrity report: summary counts plus inspectable issue
 * lists grouped by severity. Receives a ready-built report and never fetches
 * data itself; navigation/wiring belongs to the caller.
 */
export const IntegrityReport: React.FC<IntegrityReportProps> = ({ report, onClose, onSelectIssue }) => {
  const { theme } = useWorkspaceUI();
  const { t } = useLanguage();
  const isLight = theme === 'light';
  const hasIssues = report.errors.length > 0 || report.warnings.length > 0;

  return (
    <section
      aria-label={t('integrity.title')}
      className={`rounded-2xl border p-4 bg-surface border-line text-ink`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-black flex items-center gap-2">
            {hasIssues ? (
              <AlertTriangle className="w-5 h-5 text-warn" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-ok" />
            )}
            {t('integrity.title')}
          </h2>
          <p className="text-[11px] opacity-60 mt-1">{t('integrity.summary', { valid: report.validReferences, warnings: report.warnings.length, errors: report.errors.length, media: report.mediaVerified })}</p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label={t('integrity.close')} className="p-1.5">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!hasIssues && (
        <div className="py-6 text-center">
          <CheckCircle2 className="w-10 h-10 text-ok mx-auto" />
          <div className="mt-2 text-sm font-bold">{t('integrity.noBroken')}</div>
          <p className="text-xs opacity-60 mt-1">{t('integrity.allResolve')}</p>
        </div>
      )}

      {report.errors.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold flex items-center gap-1.5">
            <XCircle className="w-4 h-4 text-rose-500" /> {t('integrity.errors')} · {report.errors.length}
          </h3>
          <div className="mt-2 space-y-1.5">
            {report.errors.map((issue, index) => (
              <IssueRow key={`${issue.code}-${issue.entityId ?? index}`} issue={issue} isLight={isLight} onSelectIssue={onSelectIssue} />
            ))}
          </div>
        </div>
      )}

      {report.warnings.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-warn" /> {t('integrity.warnings')} · {report.warnings.length}
          </h3>
          <div className="mt-2 space-y-1.5">
            {report.warnings.map((issue, index) => (
              <IssueRow key={`${issue.code}-${issue.entityId ?? index}`} issue={issue} isLight={isLight} onSelectIssue={onSelectIssue} />
            ))}
          </div>
        </div>
      )}

      {report.unreachableAssets.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold flex items-center gap-1.5">
            <Database className="w-4 h-4 opacity-60" /> {t('integrity.unreachable')} · {report.unreachableAssets.length}
          </h3>
          <ul className={`mt-2 rounded-xl border p-3 space-y-1 text-[11px] font-mono border-line`}>
            {report.unreachableAssets.map((id) => (
              <li key={id} className="opacity-80">{id}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
