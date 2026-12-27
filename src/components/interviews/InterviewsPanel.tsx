import React, { useEffect, useRef, useState } from 'react';
import { CalendarPlus, ListPlus, Mic, Plus, Star, ThumbsUp, Trash2, UserPlus, Video } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import {
  canBeFollowUp, createInterview, groupQuestions, insertQuestions, interviewCandidates, moveQuestion, newQuestion,
  numberQuestions, parseQuestionList, questionStats, questionsToAdd, removeQuestion, renameSection, sectionOf,
  STARTER_SETS, updateQuestion, type InsertPoint, type ParsedQuestion, type PersonSource,
} from '../../domain/client/interviews';
import type { Interview, InterviewQuestion } from '../../domain/client/types';
import { setProjectSectionCommand, type SetProjectSectionInput } from '../../domain/commands/projectSection';
import { BUILT_IN_ASSEMBLIES } from '../../domain/plan/assemblies';
import { usePersistentUiState } from '../../utils/usePersistentUiState';
import { useInsertAssembly } from '../canvas/useAssemblyLibrary';
import { EmptyState } from '../common/EmptyState';
import { useDialogs } from '../dialog/DialogProvider';
import { ElapsedTimer } from './ElapsedTimer';
import { CommitField, fieldClass, iconButton, primaryButton, toolButton } from './fields';
import { GoodAnswers } from './GoodAnswers';
import { QuestionRow, type QuestionActions } from './QuestionRow';
import { SlotForm } from './SlotForm';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import { displayRole } from '../contacts/roleLabels';
import type { I18nKey } from '../../i18n/dictionary';

/** Display names for domain starter question sets; set contents stay untouched. */
const STARTER_SET_LABEL_KEYS: Record<string, I18nKey> = {
  founder: 'interviews.starter.founder',
  customer: 'interviews.starter.customer',
  documentary: 'interviews.starter.documentary',
  vox: 'interviews.starter.vox',
};

const NO_INTERVIEWS: Interview[] = [];

/** The line being typed; it reaches the project only once it has text. */
function DraftLine({ followUp, onSave, onCancel, onPasteList }: {
  followUp: boolean;
  onSave: (text: string, more: false | 'question' | 'followUp') => void;
  onCancel: () => void;
  onPasteList: (list: string) => void;
}) {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  // Enter saves and remounts this line; the blur that follows must not save twice.
  const done = useRef(false);
  useEffect(() => ref.current?.focus(), []);
  return (
    <li className={`list-none border-b border-line py-1 ${followUp ? 'pl-6 @xl:pl-10' : ''}`}>
      <input
        ref={ref}
        value={text}
        aria-label={followUp ? t('interviews.newFollowUp') : t('interviews.newQuestion')}
        placeholder={followUp ? t('interviews.followUpPlaceholder') : t('interviews.questionPlaceholder')}
        className={`${fieldClass} w-full`}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (done.current) return;
          if (text.trim()) onSave(text, false);
          else onCancel();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape') {
            done.current = true;
            onCancel();
          } else if (event.key === 'Enter') {
            event.preventDefault();
            done.current = true;
            if (text.trim()) onSave(text, event.shiftKey || followUp ? 'followUp' : 'question');
            else onCancel();
          }
        }}
        onPaste={(event) => {
          const list = event.clipboardData.getData('text');
          if (!list.trim().includes('\n')) return;
          event.preventDefault();
          done.current = true;
          onPasteList(list);
        }}
      />
    </li>
  );
}

export const InterviewsPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand, activeSetup } = useFloorPlan();
  const { setActiveRightTab, openExportModal } = useWorkspaceUI();
  const { confirm, prompt } = useDialogs();
  const insertAssembly = useInsertAssembly();
  const interviews = project.interviews ?? NO_INTERVIEWS;
  const onCamera = project.onCamera ?? [];

  const [selectedId, setSelectedId] = usePersistentUiState<string>(`interview_selected_${project.id}`, '');
  const [onSet, setOnSet] = usePersistentUiState(`interview_on_set_${project.id}`, false);
  const [view, setView] = useState<'questions' | 'good'>('questions');
  const [draft, setDraft] = useState<(InsertPoint & { key: number }) | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [drawer, setDrawer] = useState<'add' | 'slot' | null>(null);

  const interview = interviews.find((candidate) => candidate.id === selectedId) ?? interviews[0];
  const questions = interview?.questions ?? [];
  const candidates = interviewCandidates(interviews, onCamera, project.people ?? []);

  const write = (sections: SetProjectSectionInput['sections'], description: string) =>
    runCommand(setProjectSectionCommand, { sections, description }, { domain: 'project' });
  const saveInterview = (patch: Partial<Interview>, description: string) => {
    if (interview) write({ interviews: interviews.map((item) => (item.id === interview.id ? { ...item, ...patch } : item)) }, description);
  };
  const saveQuestions = (next: InterviewQuestion[], description: string) => saveInterview({ questions: next }, description);

  const select = (id: string) => {
    setSelectedId(id);
    setView('questions');
    setDraft(null);
    setDrawer(null);
  };

  const addPerson = (source: Omit<PersonSource, 'key'>) => {
    if (!source.name.trim()) return;
    const created = createInterview(source, onCamera);
    write(
      { interviews: [...interviews, created.interview], ...(created.onCamera ? { onCamera: created.onCamera } : {}) },
      `Add ${created.interview.name} to interviews`,
    );
    select(created.interview.id);
    setAdding(false);
    setNewName('');
  };

  const deleteInterview = async () => {
    if (!interview) return;
    const ok = await confirm({
      title: t('interviews.deleteInterviewTitle', { name: interview.name }),
      message: t('interviews.deleteInterviewMessage'),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (ok) write({ interviews: interviews.filter((item) => item.id !== interview.id) }, `Delete ${interview.name}'s interview`);
  };

  const openDraft = (at: InsertPoint) => setDraft((current) => ({ ...at, key: (current?.key ?? 0) + 1 }));

  const addList = (parsed: Array<ParsedQuestion & { mustAsk?: boolean }>, description: string) => {
    // Keeps each pasted section together, after whatever that section already holds.
    const next = questionsToAdd(questions, parsed).reduce((list, question) => insertQuestions(list, [question], { section: question.section }), questions);
    if (next !== questions) saveQuestions(next, description);
    setDraft(null);
    setDrawer(null);
  };

  const pasteAt = (at: InsertPoint, list: string, base: InterviewQuestion[]) => {
    const added = parseQuestionList(list, at.section).map((item) => newQuestion(item.text, item));
    if (!added.length) return;
    // Lines under a new heading belong to that section, not at the insert point.
    const here = added.filter((question) => sectionOf(question) === (at.section ?? ''));
    let next = here.length ? insertQuestions(base, here, at) : base;
    for (const question of added.filter((item) => !here.includes(item))) next = insertQuestions(next, [question], { section: question.section });
    saveQuestions(next, `Paste ${added.length} questions`);
    setDraft(null);
  };

  const saveDraft = (text: string, more: false | 'question' | 'followUp') => {
    if (!draft) return;
    const followUp = draft.followUp || false;
    const question = newQuestion(text, { section: draft.section, followUp });
    saveQuestions(insertQuestions(questions, [question], draft), 'Add question');
    if (more) openDraft({ afterId: question.id, section: draft.section, followUp: more === 'followUp' });
    else setDraft(null);
  };

  const actions: QuestionActions = {
    patch: (id, patch, description) => saveQuestions(updateQuestion(questions, id, patch), description),
    next: (question, text, followUp) => {
      if (text !== question.text) saveQuestions(updateQuestion(questions, question.id, { text }), 'Edit question');
      openDraft({ afterId: question.id, section: sectionOf(question), followUp });
    },
    move: (id, direction) => saveQuestions(moveQuestion(questions, id, direction), 'Reorder questions'),
    remove: (id) => saveQuestions(removeQuestion(questions, id), 'Delete question'),
    paste: (question, list) => pasteAt({ afterId: question.id, section: sectionOf(question) }, list, questions),
  };

  const addSection = async () => {
    const name = (await prompt({ title: t('interviews.newSection'), label: t('interviews.sectionName'), placeholder: t('interviews.sectionPlaceholder'), requireValue: true, confirmLabel: t('interviews.add') }))?.trim();
    if (name) openDraft({ section: name });
  };

  const deleteSection = async (name: string) => {
    const count = questions.filter((question) => sectionOf(question) === name).length;
    const ok = await confirm({ title: t('interviews.deleteSectionTitle', { name }), message: t(count === 1 ? 'interviews.deleteSectionOne' : 'interviews.deleteSectionMany', { count }), confirmLabel: t('common.delete'), danger: true });
    if (ok) saveQuestions(questions.filter((question) => sectionOf(question) !== name), `Delete section ${name}`);
  };

  const insertSetup = async () => {
    const assembly = BUILT_IN_ASSEMBLIES.find((item) => item.id === 'assembly-builtin-interview');
    if (!assembly) return;
    const ok = await confirm({
      title: t('interviews.insertSetupTitle'),
      message: t('interviews.insertSetupMessage', { name: activeSetup.name }),
      confirmLabel: t('interviews.addToPlan'),
    });
    if (!ok) return;
    insertAssembly(assembly);
    setActiveRightTab('inspector');
  };

  const stats = questionStats(questions);
  const numbers = numberQuestions(questions);
  const sections = groupQuestions(questions);
  if (draft && !sections.some((section) => section.name === (draft.section ?? ''))) sections.push({ name: draft.section ?? '', families: [] });

  // The line is shown where the question will land: past the follow-ups, unless it is one.
  const family = sections.flatMap((section) => section.families).find((items) => items.some((item) => item.id === draft?.afterId));
  const draftAfter = draft?.followUp ? draft.afterId : family?.at(-1)?.id;

  const draftLine = draft && (
    <DraftLine key={draft.key} followUp={Boolean(draft.followUp)} onSave={saveDraft} onCancel={() => setDraft(null)} onPasteList={(list) => pasteAt(draft, list, questions)} />
  );

  const addPersonForm = (
    <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); addPerson({ name: newName }); }}>
      {candidates.length > 0 && (
        <select
          aria-label={t('interviews.addExistingLabel')}
          className={`${fieldClass} w-full`}
          value=""
          onChange={(event) => {
            const source = candidates.find((candidate) => candidate.key === event.target.value);
            if (source) addPerson(source);
          }}
        >
          <option value="">{t('interviews.fromProject')}</option>
          {candidates.map((candidate) => <option key={candidate.key} value={candidate.key}>{candidate.name}{candidate.role ? ` · ${displayRole(t, candidate.role)}` : ''}</option>)}
        </select>
      )}
      <div className="flex gap-2">
        <input aria-label={t('interviews.newPersonName')} placeholder={t('interviews.newNamePlaceholder')} value={newName} onChange={(event) => setNewName(event.target.value)} className={`${fieldClass} min-w-0 flex-1`} />
        <button type="submit" className={primaryButton} disabled={!newName.trim()}>{t('interviews.add')}</button>
      </div>
    </form>
  );

  if (!interview) {
    return (
      <div className="h-full overflow-y-auto bg-surface p-4 text-ink">
        <EmptyState icon={<Mic className="size-6" />} title={t('interviews.emptyTitle')} offerExamples={false}>
          {t('interviews.emptyHint')}
        </EmptyState>
        <div className="mx-auto mt-4 max-w-sm">{addPersonForm}</div>
      </div>
    );
  }

  return (
    <div className="@container flex h-full min-h-0 flex-col bg-surface text-ink">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <PdfExportButton onClick={() => openExportModal('interviews')} title={t('interviews.pdfTitle')} />
        {!onSet && (
          <>
            <button type="button" className={primaryButton} onClick={() => { setView('questions'); openDraft({ section: sections.at(-1)?.name }); }}><Plus className="size-3.5" /> {t('interviews.addQuestion')}</button>
            <button type="button" className={toolButton} onClick={() => void insertSetup()}><Video className="size-3.5" /> {t('interviews.interviewSetup')}</button>
          </>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" role="switch" aria-checked={onSet} className={`${toolButton} min-h-11`} onClick={() => { setOnSet(!onSet); setView('questions'); setDraft(null); setDrawer(null); }}>
            <span aria-hidden="true" className={`flex h-5 w-9 items-center rounded-full p-0.5 ${onSet ? 'justify-end bg-accent' : 'justify-start bg-surface-sunken border border-line-strong'}`}><span className="size-3.5 rounded-full bg-white shadow" /></span>
            {t('interviews.onSet')}
          </button>
          <button type="button" className={`${toolButton} min-h-11`} aria-pressed={view === 'good'} onClick={() => setView(view === 'good' ? 'questions' : 'good')}><ThumbsUp className="size-3.5" /> {t('interviews.goodAnswers')}</button>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col @2xl:flex-row">
        <nav aria-label={t('interviews.peopleNav')} className="flex shrink-0 gap-1 overflow-x-auto border-b border-line p-2 @2xl:w-56 @2xl:flex-col @2xl:overflow-y-auto @2xl:border-b-0 @2xl:border-r">
          {interviews.map((item) => {
            const counts = questionStats(item.questions);
            const active = item.id === interview.id;
            return (
              <button key={item.id} type="button" aria-current={active ? 'true' : undefined} onClick={() => select(item.id)} className={`min-h-11 w-44 shrink-0 rounded-lg border px-2.5 py-1.5 text-left @2xl:w-full ${active ? 'border-line-strong bg-surface-sunken' : 'border-transparent hover:bg-surface-sunken'}`}>
                <span className="block truncate text-sm font-semibold text-ink">{item.name}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {counts.total === 0 ? t('interviews.noQuestionsYet') : t(counts.total === 1 ? 'interviews.questionCountOne' : 'interviews.questionCountMany', { count: counts.total, mustAsk: counts.mustAsk })}
                  {onSet && counts.total > 0 ? t('interviews.askedCount', { count: counts.asked }) : ''}
                </span>
              </button>
            );
          })}
          <button type="button" className={`${toolButton} min-h-11 shrink-0 justify-center`} aria-expanded={adding} onClick={() => setAdding(!adding)}><UserPlus className="size-3.5" /> {t('interviews.addSomeone')}</button>
          {adding && <div className="w-64 shrink-0 @2xl:w-full">{addPersonForm}</div>}
        </nav>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {view === 'good' ? (
            <GoodAnswers interviews={interviews} projectTitle={project.title} onOpen={select} />
          ) : (
            <div className="mx-auto max-w-3xl px-3 pb-24 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-48 flex-1">
                  <CommitField key={`name-${interview.id}`} value={interview.name} aria-label={t('interviews.name')} className="w-full bg-transparent text-xl font-semibold text-ink" onCommit={(name) => { if (name.trim()) saveInterview({ name: name.trim() }, 'Rename interviewee'); }} />
                  <CommitField key={`role-${interview.id}`} value={interview.role ?? ''} aria-label={t('interviews.role')} placeholder={t('interviews.rolePlaceholder')} className="w-full bg-transparent text-sm text-ink-muted" onCommit={(role) => saveInterview({ role: role.trim() || undefined }, 'Edit interviewee role')} />
                </div>
                {onSet ? <ElapsedTimer key={interview.id} interviewId={interview.id} /> : (
                  <>
                    <button type="button" className={toolButton} aria-expanded={drawer === 'add'} onClick={() => setDrawer(drawer === 'add' ? null : 'add')}><ListPlus className="size-3.5" /> {t('interviews.questionSets')}</button>
                    <button type="button" className={toolButton} aria-expanded={drawer === 'slot'} onClick={() => setDrawer(drawer === 'slot' ? null : 'slot')}><CalendarPlus className="size-3.5" /> {t('interviews.addToCallSheet')}</button>
                    <button type="button" className={iconButton} aria-label={t('interviews.deleteInterviewLabel', { name: interview.name })} onClick={() => void deleteInterview()}><Trash2 className="size-4" /></button>
                  </>
                )}
              </div>

              {!onSet && drawer === 'slot' && <div className="mt-3 rounded-xl border border-line bg-surface-sunken p-3"><SlotForm key={interview.id} interview={interview} /></div>}
              {!onSet && (drawer === 'add' || (questions.length === 0 && !draft)) && (
                <div className="mt-3 space-y-2 rounded-xl border border-line bg-surface-sunken p-3">
                  <p className="text-xs text-ink-muted">{t('interviews.starterHint')}</p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_SETS.map((set) => (
                      <button key={set.id} type="button" className={toolButton} onClick={() => addList(parseQuestionList(set.list), `Add ${set.name} questions`)}>{STARTER_SET_LABEL_KEYS[set.id] ? t(STARTER_SET_LABEL_KEYS[set.id]) : set.name}</button>
                    ))}
                  </div>
                  {interviews.some((item) => item.id !== interview.id && item.questions.length) && (
                    <select
                      aria-label={t('interviews.copyFromLabel')}
                      className={`${fieldClass} w-full`}
                      value=""
                      onChange={(event) => {
                        const source = interviews.find((item) => item.id === event.target.value);
                        if (source) addList(source.questions, `Copy questions from ${source.name}`);
                      }}
                    >
                      <option value="">{t('interviews.copyFrom')}</option>
                      {interviews.filter((item) => item.id !== interview.id && item.questions.length).map((item) => <option key={item.id} value={item.id}>{item.name} ({item.questions.length})</option>)}
                    </select>
                  )}
                </div>
              )}

              {onSet && stats.mustAsk > 0 && (
                <section aria-label={t('interviews.stillToAsk')} className="sticky top-0 z-10 mt-3 max-h-48 overflow-y-auto rounded-xl border-2 border-amber-400 bg-surface p-2 shadow-md">
                  <h3 className="flex items-center gap-1.5 px-1 text-sm font-semibold text-ink">
                    <Star className="size-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                    {stats.stillToAsk.length ? t('interviews.stillToAskCount', { count: stats.stillToAsk.length }) : t('interviews.allMustAskAsked')}
                  </h3>
                  {stats.stillToAsk.map((question) => (
                    <button key={question.id} type="button" className="flex min-h-11 w-full items-center gap-2 rounded-lg px-1 text-left text-base text-ink hover:bg-surface-sunken" onClick={() => document.getElementById(`interview-${question.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>
                      <span className="w-8 shrink-0 text-right text-xs text-ink-muted">{numbers.get(question.id)}</span>
                      {question.text}
                    </button>
                  ))}
                </section>
              )}

              {onSet && questions.length === 0 && <p className="mt-4 text-sm text-ink-muted">{t('interviews.noQuestionsOnSet')}</p>}

              {sections.map((section) => (
                <section key={section.name || '(none)'} className="mt-4">
                  {section.name && (
                    <div className="flex items-center gap-1 border-b border-line-strong">
                      {onSet ? <h3 className="flex-1 py-2 text-sm font-bold text-ink">{section.name}</h3> : (
                        <>
                          <CommitField key={section.name} value={section.name} aria-label={t('interviews.sectionName')} className="min-h-9 min-w-0 flex-1 bg-transparent text-sm font-bold text-ink" onCommit={(name) => { saveQuestions(renameSection(questions, section.name, name), 'Rename section'); setDraft(null); }} />
                          <button type="button" className={iconButton} aria-label={t('interviews.addQuestionToSection', { name: section.name })} onClick={() => openDraft({ section: section.name })}><Plus className="size-4" /></button>
                          <button type="button" className={iconButton} aria-label={t('interviews.deleteSectionLabel', { name: section.name })} onClick={() => void deleteSection(section.name)}><Trash2 className="size-4" /></button>
                        </>
                      )}
                    </div>
                  )}
                  <ul>
                    {section.families.flat().map((question) => (
                      <React.Fragment key={question.id}>
                        <QuestionRow question={question} number={numbers.get(question.id) ?? ''} onSet={onSet} canIndent={canBeFollowUp(questions, question.id)} actions={actions} />
                        {!onSet && draftAfter === question.id && draftLine}
                      </React.Fragment>
                    ))}
                    {!onSet && draft && !draft.afterId && (draft.section ?? '') === section.name && draftLine}
                  </ul>
                </section>
              ))}

              {!onSet && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={toolButton} onClick={() => openDraft({ section: sections.at(-1)?.name })}><Plus className="size-3.5" /> {t('interviews.question')}</button>
                  <button type="button" className={toolButton} onClick={() => void addSection()}><Plus className="size-3.5" /> {t('interviews.section')}</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
