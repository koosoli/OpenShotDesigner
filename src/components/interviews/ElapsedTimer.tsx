import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatElapsed } from '../../domain/client/interviews';
import { usePersistentUiState } from '../../utils/usePersistentUiState';
import { iconButton } from './fields';
import { useLanguage } from '../../i18n/LanguageContext';

/** Running time of this sitting. Stored per viewer, so switching pages keeps it going. */
export const ElapsedTimer: React.FC<{ interviewId: string }> = ({ interviewId }) => {
  const { t } = useLanguage();
  const [timer, setTimer] = usePersistentUiState<{ since: number | null; banked: number }>(`interview_timer_${interviewId}`, { since: null, banked: 0 });
  const [now, setNow] = useState(() => Date.now());
  const running = timer.since !== null;

  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, [running]);

  const elapsed = timer.banked + (timer.since === null ? 0 : Math.max(0, now - timer.since));
  const toggle = () => {
    const at = Date.now();
    setNow(at);
    setTimer(running ? { since: null, banked: elapsed } : { since: at, banked: timer.banked });
  };

  return (
    <span className="flex items-center gap-1">
      <span role="timer" aria-label={t('interviews.elapsedLabel')} className="min-w-16 text-right text-xl font-semibold tabular-nums text-ink">{formatElapsed(elapsed)}</span>
      <button type="button" className={`${iconButton} size-11`} aria-label={running ? t('interviews.pauseTimer') : t('interviews.startTimer')} onClick={toggle}>
        {running ? <Pause className="size-5" /> : <Play className="size-5" />}
      </button>
      <button type="button" className={`${iconButton} size-11`} aria-label={t('interviews.resetTimer')} disabled={running || elapsed === 0} onClick={() => setTimer({ since: null, banked: 0 })}>
        <RotateCcw className="size-4" />
      </button>
    </span>
  );
};
