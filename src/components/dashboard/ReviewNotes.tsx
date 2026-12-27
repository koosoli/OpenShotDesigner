import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageSquareText, Plus, Reply, Trash2, X } from 'lucide-react';
import { updateReviewCommentsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import type { ReviewComment, ReviewTargetKind } from '../../domain/comments';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import { useLanguage } from '../../i18n/LanguageContext';

interface TargetOption { kind: ReviewTargetKind; id: string; label: string }

/** `inline` sits in a bar (full-page workspaces); otherwise it floats over the plan. */
export const ReviewNotes: React.FC<{ inline?: boolean }> = ({ inline = false }) => {
  const { project, runCommand, displaySettings } = useFloorPlan();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [targetKey, setTargetKey] = useState(() => `project:${project.id}`);
  const [priority, setPriority] = useState<ReviewComment['priority']>('normal');
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const comments = project.reviewComments ?? [];
  const dialogRef = useDialogFocusTrap(open);

  const targets = useMemo((): TargetOption[] => [
    { kind: 'project', id: project.id, label: t('review.targetProject', { title: project.title }) },
    ...project.setups.map((setup) => ({ kind: 'scene' as const, id: setup.id, label: t('review.targetScene', { number: setup.sceneNumber, name: setup.name }) })),
    ...project.setups.flatMap((setup) => setup.shots.map((shot) => ({ kind: 'shot' as const, id: shot.id, label: t('review.targetShot', { number: shot.shotNumber, name: shot.name || t('review.untitled') }) }))),
    ...(project.people ?? []).map((person) => ({ kind: 'person' as const, id: person.id, label: t('review.targetPerson', { name: person.displayName }) })),
    ...(project.locations ?? []).map((location) => ({ kind: 'location' as const, id: location.id, label: t('review.targetLocation', { name: location.name }) })),
    ...(project.productionDays ?? []).map((day) => ({ kind: 'production_day' as const, id: day.id, label: t('review.targetDay', { name: day.name }) })),
    ...project.setups.flatMap((setup) => setup.elements.map((element) => ({ kind: 'plan_element' as const, id: element.id, label: t('review.targetPlan', { name: element.name }) }))),
  ], [project, t]);

  useEffect(() => {
    if (!targets.some((target) => `${target.kind}:${target.id}` === targetKey)) {
      setTargetKey(`project:${project.id}`);
    }
  }, [project.id, targetKey, targets]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const mutate = (change: (current: ReviewComment[]) => ReviewComment[]) =>
    runCommand(updateReviewCommentsCommand, { update: change });
  const addComment = () => {
    const target = targets.find((candidate) => `${candidate.kind}:${candidate.id}` === targetKey) ?? targets[0];
    if (!target || !body.trim()) return;
    mutate((current) => [...current, { id: createId('comment'), targetKind: target.kind, targetId: target.id, targetLabel: target.label, body: body.trim(), priority, createdAt: new Date().toISOString(), replies: [] }]);
    setBody('');
  };
  const patch = (id: string, change: (comment: ReviewComment) => ReviewComment) =>
    mutate((current) => current.map((comment) => comment.id === id ? change(comment) : comment));

  const unresolved = comments.filter((comment) => !comment.resolvedAt).length;
  // Opt-in chrome: the floating button stays out of the way until switched on
  // in Viewing Options, like the readiness summary.
  if (displaySettings.showReviewNotes !== true) return null;
  return (
    <>
      <button onClick={() => setOpen(true)} className={`${inline ? 'h-8 px-2.5 rounded-lg whitespace-nowrap' : 'absolute top-14 right-3 z-30 h-9 px-3 rounded-xl shadow-lg backdrop-blur'} border flex items-center gap-2 text-[11px] font-bold bg-white/90 dark:bg-slate-900/90 border-line-strong`}>
        <MessageSquareText className="w-4 h-4 text-violet-500" /> {t('review.short')} · {unresolved}
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div ref={dialogRef} tabIndex={-1} className={`relative w-full max-w-2xl max-h-[82vh] overflow-hidden rounded-2xl border shadow-2xl bg-surface border-line-strong text-ink`} role="dialog" aria-modal="true" aria-labelledby="review-title">
            <div className="p-4 border-b border-inherit flex justify-between"><div><h2 id="review-title" className="font-black flex items-center gap-2"><MessageSquareText className="w-5 h-5 text-violet-500" /> {t('review.title')}</h2><p className="text-[11px] opacity-60 mt-1">{t('review.desc')}</p></div><button onClick={() => setOpen(false)} aria-label={t('review.close')}><X className="w-4 h-4" /></button></div>
            <div className="p-4 overflow-y-auto max-h-[68vh]">
              <div className={`rounded-xl border p-3 bg-surface-sunken border-line`}>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <select value={targetKey} onChange={(event) => setTargetKey(event.target.value)} className="rounded-lg border bg-transparent px-2 py-2 text-xs">
                    {targets.map((target) => <option key={`${target.kind}:${target.id}`} value={`${target.kind}:${target.id}`}>{target.label}</option>)}
                  </select>
                  <select value={priority} onChange={(event) => setPriority(event.target.value as ReviewComment['priority'])} className="rounded-lg border bg-transparent px-2 text-xs"><option value="normal">{t('review.normal')}</option><option value="important">{t('review.important')}</option><option value="urgent">{t('review.urgent')}</option></select>
                  <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder={t('shell.review.placeholder')} className="col-span-2 rounded-lg border bg-transparent px-2 py-2 text-xs resize-y" rows={2} />
                </div>
                <button onClick={addComment} disabled={!body.trim()} className="mt-2 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-bold disabled:opacity-40 flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> {t('review.addNote')}</button>
              </div>
              <div className="mt-3 space-y-2">
                {[...comments].reverse().map((comment) => (
                  <article key={comment.id} className={`rounded-xl border p-3 ${comment.resolvedAt ? 'opacity-55' : ''} border-line`}>
                    <div className="flex items-start gap-2"><div className="flex-1"><div className="text-[10px] font-black uppercase text-violet-500">{comment.targetLabel} · {t(`review.${comment.priority ?? 'normal'}` as 'review.normal' | 'review.important' | 'review.urgent')}</div><p className="text-xs mt-1 whitespace-pre-wrap">{comment.body}</p><div className="text-[10px] opacity-45 mt-1">{new Date(comment.createdAt).toLocaleString()}</div></div><button onClick={() => patch(comment.id, (current) => ({ ...current, resolvedAt: current.resolvedAt ? undefined : new Date().toISOString() }))} title={t('review.resolveReopen')}><CheckCircle2 className={`w-4 h-4 ${comment.resolvedAt ? 'text-ok' : ''}`} /></button><button onClick={() => mutate((current) => current.filter((candidate) => candidate.id !== comment.id))} title={t('review.deleteThread')}><Trash2 className="w-4 h-4 text-rose-500" /></button></div>
                    {comment.replies.map((reply) => <div key={reply.id} className="ml-5 mt-2 pl-2 border-l-2 border-violet-500/30 text-[11px]"><p>{reply.body}</p><span className="text-[10px] opacity-40">{new Date(reply.createdAt).toLocaleString()}</span></div>)}
                    {replyFor === comment.id ? <div className="mt-2 flex gap-1.5"><input autoFocus value={replyBody} onChange={(event) => setReplyBody(event.target.value)} className="flex-1 rounded-lg border bg-transparent px-2 py-1.5 text-xs" placeholder={t('review.replyPlaceholder')} /><button onClick={() => { if (replyBody.trim()) patch(comment.id, (current) => ({ ...current, replies: [...current.replies, { id: createId('reply'), body: replyBody.trim(), createdAt: new Date().toISOString() }] })); setReplyBody(''); setReplyFor(null); }} className="px-2 rounded-lg bg-accent text-white text-xs">{t('review.send')}</button></div> : <button onClick={() => setReplyFor(comment.id)} className="mt-2 text-[10px] text-violet-500 flex items-center gap-1"><Reply className="w-3 h-3" /> {t('review.reply')}</button>}
                  </article>
                ))}
                {!comments.length && <p className="py-8 text-center text-xs opacity-50">{t('review.none')}</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
