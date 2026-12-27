import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Clock, CornerDownRight, IndentDecrease, IndentIncrease, NotebookPen, Star, ThumbsUp, Trash2 } from 'lucide-react';
import { clockStamp } from '../../domain/client/interviews';
import type { InterviewQuestion } from '../../domain/client/types';
import { CommitField, fieldClass, iconButton, toolButton } from './fields';
import { useLanguage } from '../../i18n/LanguageContext';

export interface QuestionActions {
  patch: (id: string, patch: Partial<InterviewQuestion>, description: string) => void;
  /** Save the text and open a new line below (a follow-up when asked). */
  next: (question: InterviewQuestion, text: string, followUp: boolean) => void;
  move: (id: string, direction: -1 | 1) => void;
  remove: (id: string) => void;
  paste: (question: InterviewQuestion, list: string) => void;
}

interface QuestionRowProps {
  question: InterviewQuestion;
  number: string;
  onSet: boolean;
  canIndent: boolean;
  actions: QuestionActions;
}

export const QuestionRow: React.FC<QuestionRowProps> = ({ question, number, onSet, canIndent, actions }) => {
  const { t } = useLanguage();
  const [noteOpen, setNoteOpen] = useState(false);
  const showNote = noteOpen || Boolean(question.answer || question.timecode) || (onSet && Boolean(question.goodAnswer));
  const { id } = question;
  const label = t('interviews.questionLabel', { number });
  const size = onSet ? 'size-12' : '';

  const star = (
    <button type="button" className={`${iconButton} ${size}`} aria-pressed={Boolean(question.mustAsk)} aria-label={t('interviews.mustAskLabel', { label })} title={t('interviews.mustAsk')} onClick={() => actions.patch(id, { mustAsk: !question.mustAsk }, question.mustAsk ? 'Unstar question' : 'Star question as must ask')}>
      <Star className={`size-4 ${question.mustAsk ? 'fill-amber-400 text-amber-500' : ''}`} />
    </button>
  );

  return (
    <li id={`interview-${id}`} className={`scroll-mt-40 border-b border-line py-1 ${question.followUp ? 'pl-6 @xl:pl-10' : ''}`}>
      <div className="flex flex-wrap items-center gap-x-1">
        {onSet && (
          <label className="grid size-12 shrink-0 cursor-pointer place-items-center">
            <input type="checkbox" className="size-6 accent-sky-600" checked={Boolean(question.asked)} aria-label={t('interviews.askedLabel', { label })} onChange={() => actions.patch(id, { asked: !question.asked }, question.asked ? 'Mark question not asked' : 'Tick question asked')} />
          </label>
        )}
        <span className="w-8 shrink-0 text-right text-xs tabular-nums text-ink-muted">
          {question.followUp && <CornerDownRight className="mr-0.5 inline size-3.5" aria-hidden="true" />}{number}
        </span>
        {onSet ? (
          <span className={`min-w-40 flex-1 px-1 py-2 text-lg leading-snug ${question.asked ? 'text-ink-muted' : 'text-ink'} ${question.mustAsk ? 'font-semibold' : ''}`}>{question.text}</span>
        ) : (
          <CommitField
            value={question.text}
            aria-label={t('interviews.textOfLabel', { label })}
            title={t('interviews.questionKeysTitle')}
            className={`min-h-9 min-w-40 flex-1 rounded-md bg-transparent px-1 text-sm text-ink hover:bg-surface-sunken focus:bg-field ${question.mustAsk ? 'font-semibold' : ''}`}
            onCommit={(text) => (text.trim() ? actions.patch(id, { text: text.trim() }, 'Edit question') : actions.remove(id))}
            onKey={(event, draft) => {
              if (event.key === 'Enter' && draft.trim()) actions.next(question, draft.trim(), event.shiftKey || Boolean(question.followUp));
              else if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) actions.move(id, event.key === 'ArrowUp' ? -1 : 1);
              else return false;
              event.preventDefault();
              return true;
            }}
            onPaste={(event) => {
              const list = event.clipboardData.getData('text');
              if (!list.trim().includes('\n')) return;
              event.preventDefault();
              actions.paste(question, list);
            }}
          />
        )}
        <span className="ml-auto flex items-center">
          {star}
          {onSet ? (
            <>
              <button type="button" className={`${iconButton} ${size}`} aria-pressed={Boolean(question.goodAnswer)} aria-label={t('interviews.goodAnswerLabel', { label })} title={t('interviews.goodAnswer')} onClick={() => actions.patch(id, question.goodAnswer ? { goodAnswer: false } : { goodAnswer: true, asked: true }, question.goodAnswer ? 'Unmark good answer' : 'Mark good answer')}>
                <ThumbsUp className={`size-5 ${question.goodAnswer ? 'fill-emerald-500 text-emerald-600' : ''}`} />
              </button>
              <button type="button" className={`${iconButton} ${size}`} aria-expanded={showNote} aria-label={t('interviews.noteLabel', { label })} title={t('interviews.answerNoteTitle')} onClick={() => setNoteOpen(!noteOpen)}>
                <NotebookPen className="size-5" />
              </button>
            </>
          ) : (
            <>
              <button type="button" className={iconButton} disabled={!question.followUp && !canIndent} aria-label={question.followUp ? t('interviews.makeMainLabel', { label }) : t('interviews.makeFollowUpLabel', { label })} title={question.followUp ? t('interviews.makeMain') : t('interviews.makeFollowUp')} onClick={() => actions.patch(id, { followUp: !question.followUp }, question.followUp ? 'Outdent question' : 'Make question a follow-up')}>
                {question.followUp ? <IndentDecrease className="size-4" /> : <IndentIncrease className="size-4" />}
              </button>
              <button type="button" className={iconButton} aria-label={t('interviews.moveUpLabel', { label })} onClick={() => actions.move(id, -1)}><ArrowUp className="size-4" /></button>
              <button type="button" className={iconButton} aria-label={t('interviews.moveDownLabel', { label })} onClick={() => actions.move(id, 1)}><ArrowDown className="size-4" /></button>
              <button type="button" className={iconButton} aria-label={t('interviews.deleteLabel', { label })} onClick={() => actions.remove(id)}><Trash2 className="size-4" /></button>
            </>
          )}
        </span>
      </div>
      {showNote && (
        <div className="flex flex-wrap items-center gap-2 pb-2 pl-10">
          <CommitField value={question.answer ?? ''} aria-label={t('interviews.answerLabel', { label })} placeholder={t('interviews.whatWasSaid')} className={`${fieldClass} min-w-48 flex-[3]`} onCommit={(answer) => actions.patch(id, { answer: answer || undefined }, 'Edit answer note')} />
          <CommitField value={question.timecode ?? ''} aria-label={t('interviews.timecodeLabel', { label })} placeholder={t('interviews.timecodePlaceholder')} className={`${fieldClass} min-w-32 flex-1 tabular-nums`} onCommit={(timecode) => actions.patch(id, { timecode: timecode || undefined }, 'Edit timecode')} />
          <button type="button" className={`${toolButton} ${onSet ? 'min-h-11' : ''}`} title={t('interviews.stampTitle')} onClick={() => actions.patch(id, { timecode: [question.timecode, clockStamp(new Date())].filter(Boolean).join(', ') }, 'Stamp answer time')}>
            <Clock className="size-3.5" /> {t('interviews.now')}
          </button>
        </div>
      )}
    </li>
  );
};
