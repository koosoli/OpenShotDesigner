import React, { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { buildShareHtml, shareCastPeople, shareImageRefs, type ShareAudience } from '../../domain/share/shareHtml';
import { todayIso } from '../../domain/scheduling/calendarDate';
import { downloadBlob, safeFileName } from '../../utils/download';
import { resolvePdfRasterBytes } from '../../utils/pdf/imageBytes';
import { useLanguage } from '../../i18n/LanguageContext';

const toDataUrl = (bytes: Uint8Array, mimeType: string): string => {
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return `data:${mimeType};base64,${btoa(binary)}`;
};

const fieldClass = 'rounded-md border border-line bg-field px-2 py-1.5';
const buttonClass = 'inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 font-semibold hover:bg-surface-hover disabled:opacity-50';

/** Client plan PDF and view-only share files. Rendered on the overview. */
export const ShareActions: React.FC = () => {
  const { t } = useLanguage();
  const { project } = useFloorPlan();
  const { openExportModal } = useWorkspaceUI();
  const [audience, setAudience] = useState<ShareAudience>('client');
  const [chosenId, setChosenId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cast = audience === 'cast' ? shareCastPeople(project) : [];
  const personId = cast.some((person) => person.id === chosenId) ? chosenId : cast[0]?.id;

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      const images: Record<string, string> = {};
      // One at a time, to bound memory on boards with many large frames.
      for (const ref of shareImageRefs(project, audience)) {
        const resolved = await resolvePdfRasterBytes(ref, 1000);
        if (resolved) images[ref] = toDataUrl(resolved.bytes, resolved.mimeType);
      }
      const html = buildShareHtml({ project, audience, personId, images, generatedOn: todayIso() });
      const person = audience === 'cast' ? cast.find((candidate) => candidate.id === personId)?.name : undefined;
      const name = [safeFileName(project.title, 'Production'), audience, person && safeFileName(person, 'cast')]
        .filter(Boolean).join('_');
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${name}.html`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('share.createFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={t('overview.share')} className="grid gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => openExportModal('combined', 'client-plan')}>
          <FileText size={14} aria-hidden="true" /> {t('share.clientPlanPdf')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{t('share.viewOnlyFile')}</span>
        <label className="flex items-center gap-1.5">{t('share.for')}
          <select className={fieldClass} value={audience} onChange={(event) => setAudience(event.target.value as ShareAudience)}>
            <option value="client">{t('share.client')}</option><option value="cast">{t('share.cast')}</option><option value="crew">{t('share.crew')}</option>
          </select>
        </label>
        {audience === 'cast' && cast.length > 0 && <label className="flex items-center gap-1.5">{t('share.person')}
          <select className={fieldClass} value={personId} onChange={(event) => setChosenId(event.target.value)}>
            {cast.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>}
        <button type="button" className={buttonClass} disabled={busy || (audience === 'cast' && !personId)} onClick={() => void download()}>
          <Download size={14} aria-hidden="true" /> {busy ? t('share.preparing') : t('share.downloadHtml')}
        </button>
      </div>
      {audience === 'cast' && !cast.length && <p className="text-ink-muted">{t('share.addCastHint')}</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </section>
  );
};
