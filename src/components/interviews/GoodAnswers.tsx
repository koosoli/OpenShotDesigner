import React, { useState } from 'react';
import { Copy, Download, ThumbsUp } from 'lucide-react';
import { collectGoodAnswers, goodAnswersRows, goodAnswersText } from '../../domain/client/interviews';
import type { Interview } from '../../domain/client/types';
import { downloadCsv, safeFileName } from '../../utils/download';
import { toCsv } from '../../utils/reportOutput';
import { useDialogs } from '../dialog/DialogProvider';
import { toolButton } from './fields';

interface GoodAnswersProps {
  interviews: Interview[];
  projectTitle: string;
  onOpen: (interviewId: string) => void;
}

export const GoodAnswers: React.FC<GoodAnswersProps> = ({ interviews, projectTitle, onOpen }) => {
  const { notice } = useDialogs();
  const [copied, setCopied] = useState(false);
  const answers = collectGoodAnswers(interviews);

  const copy = () => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(goodAnswersText(answers));
        setCopied(true);
      } catch {
        await notice({ title: 'Could not copy', message: 'The browser blocked clipboard access. Download the CSV instead.' });
      }
    })();
  };

  return (
    <div className="mx-auto max-w-3xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold text-ink">Good answers ({answers.length})</h2>
        <button type="button" className={toolButton} disabled={!answers.length} onClick={copy}><Copy className="size-3.5" /> {copied ? 'Copied' : 'Copy as text'}</button>
        <button type="button" className={toolButton} disabled={!answers.length} onClick={() => downloadCsv(toCsv(goodAnswersRows(answers)), `${safeFileName(projectTitle, 'project')}_good_answers.csv`, { excelBom: true })}>
          <Download className="size-3.5" /> CSV
        </button>
      </div>
      {answers.length === 0 && (
        <p className="mt-4 text-sm text-ink-muted">Nothing marked yet. Switch on “On set” and tap the thumb next to an answer worth keeping.</p>
      )}
      <ul className="mt-3 space-y-2">
        {answers.map((entry) => (
          <li key={`${entry.interviewId}-${entry.questionId}`} className="rounded-xl border border-line bg-surface-sunken p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <ThumbsUp className="size-3.5 text-emerald-600" aria-hidden="true" />
              <button type="button" className="min-h-9 font-semibold text-accent-ink hover:underline" onClick={() => onOpen(entry.interviewId)}>{entry.person}</button>
              {entry.role && <span>{entry.role}</span>}
              {entry.timecode && <span className="ml-auto tabular-nums">{entry.timecode}</span>}
            </div>
            <p className="text-sm font-semibold text-ink">{entry.question}</p>
            {entry.answer && <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{entry.answer}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
};
