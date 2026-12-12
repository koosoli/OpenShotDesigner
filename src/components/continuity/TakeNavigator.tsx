import { ClipboardList } from 'lucide-react';
import type { Take } from '../../domain/continuity';
import { PanelTitle } from '../common/PanelHeader';

export function TakeNavigator({ takes, shotLabel, onJump }: {
  takes: readonly Take[];
  shotLabel: (shotId: string, tag?: Take['slateTag']) => string;
  onJump: (index: number) => void;
}) {
  return (
    <div className="flex items-center flex-wrap gap-3">
      <PanelTitle title="Continuity" icon={<ClipboardList />} className="mr-auto"
        subtitle={`${takes.length} ${takes.length === 1 ? 'take' : 'takes'} in the selected period`} />
      {takes.length > 0 && (
        <select value="" aria-label="Jump to take" onChange={event => onJump(Number(event.target.value))}
          className="min-w-0 max-w-full rounded-lg border border-line-strong bg-field px-3 py-2 text-xs">
          <option value="" disabled>Jump to take…</option>
          {takes.map((take, index) => (
            <option key={take.id} value={index}>
              {shotLabel(take.shotId, take.slateTag)} · T{take.takeNumber} · {take.isGoodTake === undefined ? 'Unrated' : take.isGoodTake ? 'Good' : 'NG'}
              {take.fileName && ` · ${take.fileName}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
