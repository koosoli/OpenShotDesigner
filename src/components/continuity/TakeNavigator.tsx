import { ClipboardList } from 'lucide-react';
import type { Take } from '../../domain/continuity';
import { PanelTitle } from '../common/PanelHeader';
import { useLanguage } from '../../i18n/LanguageContext';

export function TakeNavigator({ takes, shotLabel, onJump }: {
  takes: readonly Take[];
  shotLabel: (shotId: string, tag?: Take['slateTag']) => string;
  onJump: (index: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center flex-wrap gap-3">
      <PanelTitle title={t('workspace.continuity')} icon={<ClipboardList />} className="mr-auto"
        subtitle={t(takes.length === 1 ? 'continuity.subtitleOne' : 'continuity.subtitleMany', { count: takes.length })} />
      {takes.length > 0 && (
        <select value="" aria-label={t('continuity.jumpToTake')} onChange={event => onJump(Number(event.target.value))}
          className="min-w-0 max-w-full rounded-lg border border-line-strong bg-field px-3 py-2 text-xs">
          <option value="" disabled>{t('continuity.jumpToTakeEllipsis')}</option>
          {takes.map((take, index) => (
            <option key={take.id} value={index}>
              {shotLabel(take.shotId, take.slateTag)} · T{take.takeNumber} · {take.isGoodTake === undefined ? t('continuity.unrated') : take.isGoodTake ? t('continuity.good') : 'NG'}
              {take.fileName && ` · ${take.fileName}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
