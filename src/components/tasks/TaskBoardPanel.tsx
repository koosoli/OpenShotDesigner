import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  KanbanSquare,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { updateTaskBoardsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { createId } from '../../domain/ids';
import { groupPeopleByDepartment, personInitials } from '../../domain/people';
import type { Person } from '../../domain/people';
import { todayIso } from '../../domain/scheduling';
import type { Task, TaskBoard, TaskPriority } from '../../domain/tasks';
import {
  TASK_PRIORITIES,
  addChecklistItem,
  addTask,
  boardLabels,
  checklistProgress,
  createTaskBoard,
  filterTasks,
  isTaskDueSoon,
  isTaskOverdue,
  moveTask,
  removeChecklistItem,
  removeTask,
  sortedColumns,
  summarizeBoard,
  tasksInColumn,
  toggleChecklistItem,
  updateTask,
} from '../../domain/tasks';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { TaskLane, DEFAULT_COLUMN_LABEL_KEYS } from './TaskLane';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display labels for domain task priorities; stored values stay untouched. */
const PRIORITY_LABEL_KEYS: Record<TaskPriority, I18nKey> = {
  low: 'tasks.priority.low',
  normal: 'tasks.priority.normal',
  high: 'tasks.priority.high',
  urgent: 'tasks.priority.urgent',
};

const columnLabel = (t: (key: I18nKey, params?: Record<string, string | number>) => string, title: string): string =>
  DEFAULT_COLUMN_LABEL_KEYS[title] ? t(DEFAULT_COLUMN_LABEL_KEYS[title]) : title;
import { buildTaskReportPdfFilename, createTaskReportPdf, taskReportRowsFromTasks } from '../../utils/pdf';
import { bytesToBlob, downloadBlob } from '../../utils/download';

const PRIORITY_DOT: Record<TaskPriority, string> = {
  low: 'bg-slate-400',
  normal: 'bg-sky-500',
  high: 'bg-amber-500',
  urgent: 'bg-rose-500',
};

const DND_TYPE = 'application/x-cineplan-task';

interface TaskEditorProps {
  task: Task;
  board: TaskBoard;
  people: Person[];
  onChange: (updates: Partial<Task>) => void;
  onChecklistAdd: (text: string) => void;
  onChecklistToggle: (itemId: string) => void;
  onChecklistRemove: (itemId: string) => void;
  onMove: (columnId: string) => void;
  onDelete: () => void;
  onClose: () => void;
  isLight: boolean;
}

const TaskEditor: React.FC<TaskEditorProps> = ({ task, board, people, onChange, onChecklistAdd, onChecklistToggle, onChecklistRemove, onMove, onDelete, onClose, isLight: _isLight }) => {
  const { t } = useLanguage();
  const [newItem, setNewItem] = useState('');
  const inputCls = `min-h-[32px] w-full rounded-md border px-2 py-1 text-xs outline-none ${
    'border-line-strong bg-field text-ink focus:border-accent'
  }`;
  const labelCls = `text-[10px] font-bold uppercase tracking-wider text-ink-muted`;
  const progress = checklistProgress(task);
  return (
    <div className={`rounded-xl border p-3 space-y-2.5 border-sky-200 dark:border-sky-900/60 bg-accent-soft`}>
      <div className="flex items-start gap-2">
        <input value={task.title} onChange={(e) => onChange({ title: e.target.value })} className={`${inputCls} font-semibold text-sm`} placeholder={t('tasks.titlePlaceholder')} />
        <button onClick={onClose} className={`p-1.5 rounded-md hover:bg-surface-muted`} title={t('common.close')} aria-label={t('common.close')}><X className="w-4 h-4" /></button>
      </div>
      <textarea value={task.description ?? ''} onChange={(e) => onChange({ description: e.target.value || undefined })} rows={2} className={`${inputCls} resize-y`} placeholder={t('tasks.detailsPlaceholder')} />
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className={labelCls}>{t('tasks.column')}</span>
          <select value={task.columnId} onChange={(e) => onMove(e.target.value)} className={inputCls}>
            {sortedColumns(board).map((column) => <option key={column.id} value={column.id}>{columnLabel(t, column.title)}</option>)}
          </select>
        </label>
        <label className="block space-y-1">
          <span className={labelCls}>{t('tasks.priority')}</span>
          <select value={task.priority ?? 'normal'} onChange={(e) => onChange({ priority: e.target.value as TaskPriority })} className={inputCls}>
            {TASK_PRIORITIES.map((priority) => <option key={priority} value={priority}>{t(PRIORITY_LABEL_KEYS[priority])}</option>)}
          </select>
        </label>
        <label className="block space-y-1">
          <span className={labelCls}>{t('tasks.dueDate')}</span>
          <input type="date" value={task.dueDate ?? ''} onChange={(e) => onChange({ dueDate: e.target.value || undefined })} className={inputCls} />
        </label>
        <label className="block space-y-1">
          <span className={labelCls}>{t('tasks.labels')}</span>
          <input
            value={task.labels.join(', ')}
            onChange={(e) => onChange({ labels: e.target.value.split(',').map((label) => label.trim()).filter(Boolean) })}
            className={inputCls}
            placeholder={t('tasks.labelsPlaceholder')}
          />
        </label>
      </div>
      <div className="space-y-1">
        <span className={labelCls}>
          {t('tasks.assignees')}{task.assigneeIds.length > 0 && t('tasks.assignedCount', { count: task.assigneeIds.length })}
        </span>
        {people.length === 0 ? (
          <p className={`text-[11px] text-ink-muted`}>
            {t('tasks.assigneesHint')}
          </p>
        ) : (
          /* Grouped by department: a real crew list is long, and "who in
             Lighting is on this?" is the question a task board gets asked. */
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {groupPeopleByDepartment(people).map((group) => (
              <div key={group.department} className="space-y-1">
                <span className={`text-[10px] font-black uppercase tracking-wider text-ink-subtle`}>
                  {group.department}
                </span>
                <div className="flex flex-wrap gap-1">
                  {group.people.map((person) => {
                    const on = task.assigneeIds.includes(person.id);
                    return (
                      <button
                        key={person.id}
                        type="button"
                        title={person.role ? `${person.displayName} — ${person.role}` : person.displayName}
                        onClick={() => onChange({ assigneeIds: on ? task.assigneeIds.filter((id) => id !== person.id) : [...task.assigneeIds, person.id] })}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                          on ? 'bg-accent text-white border-sky-500' : 'border-line-strong text-ink-soft hover:bg-surface-hover'
                        }`}
                      >
                        {person.displayName}
                        {person.role && <span className="opacity-60 font-normal"> · {person.role}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-1">
        <span className={labelCls}>{t('tasks.checklist')} {progress.total > 0 && `· ${progress.done}/${progress.total}`}</span>
        {task.checklist.map((item) => (
          <div key={item.id} className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={item.done} onChange={() => onChecklistToggle(item.id)} className="accent-sky-600" />
            <span className={`flex-1 ${item.done ? 'line-through opacity-50' : ''}`}>{item.text}</span>
            <button
              onClick={() => onChecklistRemove(item.id)}
              className="p-0.5 text-slate-400 hover:text-rose-500"
              title={t('tasks.removeChecklistItem', { text: item.text })}
              aria-label={t('tasks.removeChecklistItem', { text: item.text })}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newItem.trim()) return;
            onChecklistAdd(newItem);
            setNewItem('');
          }}
          className="flex items-center gap-1.5"
        >
          <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder={t('tasks.addChecklistItemPlaceholder')} className={inputCls} />
          <button
            type="submit"
            disabled={!newItem.trim()}
            className="px-2 min-h-[32px] rounded-md bg-accent text-white text-xs font-bold disabled:opacity-40"
            title={t('tasks.addChecklistItem')}
            aria-label={t('tasks.addChecklistItem')}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
      <div className="flex items-center justify-between pt-1">
        <span className={`text-[10px] text-ink-muted`}>
          {t('tasks.created', { date: task.createdAt.slice(0, 10) })}{task.completedAt ? t('tasks.doneOn', { date: task.completedAt.slice(0, 10) }) : ''}
        </span>
        <button onClick={onDelete} className="px-2.5 py-1 rounded-lg border border-rose-500/40 text-rose-500 text-[11px] font-bold flex items-center gap-1 hover:bg-rose-500/10">
          <Trash2 className="w-3.5 h-3.5" /> {t('tasks.deleteTask')}
        </button>
      </div>
    </div>
  );
};

/**
 * Kanban task board (creative project management). Drag cards between
 * columns with the pointer, or use the ‹ › buttons on touch devices. All
 * mutations go through the pure `domain/tasks` logic.
 */
export const TaskBoardPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { theme } = useWorkspaceUI();
  const { confirm } = useDialogs();
  const isLight = theme === 'light';
  const boards = useMemo(() => project.taskBoards ?? [], [project.taskBoards]);
  const allTasks = useMemo(() => project.tasks ?? [], [project.tasks]);
  const people = useMemo(() => project.people ?? [], [project.people]);
  const today = todayIso();

  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const board = boards.find((candidate) => candidate.id === activeBoardId) ?? boards[0] ?? null;
  const [query, setQuery] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [labelFilter, setLabelFilter] = useState<string>('all');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  const boardTasks = useMemo(() => (board ? allTasks.filter((task) => task.boardId === board.id) : []), [allTasks, board]);
  const visibleTasks = useMemo(
    () => filterTasks(boardTasks, { query, assigneeId: assigneeFilter, label: labelFilter }),
    [boardTasks, query, assigneeFilter, labelFilter],
  );
  const labels = useMemo(() => boardLabels(boardTasks), [boardTasks]);
  const summary = board ? summarizeBoard(allTasks, board, today) : null;
  const editingTask = allTasks.find((task) => task.id === editingTaskId) ?? null;

  const exportPdf = async () => {
    if (!board) return;
    const assigneeNames = new Map(people.map((person) => [person.id, person.displayName] as const));
    const bytes = await createTaskReportPdf({
      productionTitle: project.title,
      subtitle: `${board.title} · ${visibleTasks.length} visible task${visibleTasks.length === 1 ? '' : 's'}`,
      tasks: taskReportRowsFromTasks(visibleTasks, [board], assigneeNames, today),
    });
    downloadBlob(
      bytesToBlob(bytes, 'application/pdf'),
      buildTaskReportPdfFilename({ productionTitle: project.title, qualifier: board.title }),
    );
  };

  const setTasks = (tasks: Task[]) => runCommand(updateTaskBoardsCommand, { tasks: () => tasks, description: 'Edit tasks' });

  const createBoard = () => {
    const next = createTaskBoard(createId('board'), boards.length === 0 ? t('shell.tasks.defaultBoard') : t('shell.tasks.boardNumbered', { number: boards.length + 1 }));
    runCommand(updateTaskBoardsCommand, { boards: (current) => [...current, next], description: `Add task board ${next.title}` });
    setActiveBoardId(next.id);
  };

  const renameBoard = (title: string) => {
    if (!board) return;
    runCommand(updateTaskBoardsCommand, {
      boards: (current) => current.map((candidate) => (candidate.id === board.id ? { ...candidate, title } : candidate)),
      description: 'Rename task board',
    });
  };

  const deleteBoard = () => {
    if (!board) return;
    const target = board;
    const taskCount = boardTasks.length;
    void confirm({
      title: t('tasks.deleteBoardTitle'),
      message: t('tasks.deleteBoardMessage', { title: target.title, count: taskCount }),
      confirmLabel: t('common.delete'),
      danger: true,
    }).then((confirmed) => {
      if (!confirmed) return;
      runCommand(updateTaskBoardsCommand, {
        boards: (current) => current.filter((candidate) => candidate.id !== target.id),
        tasks: (current) => current.filter((task) => task.boardId !== target.id),
        description: `Delete task board ${target.title}`,
      });
      setActiveBoardId(null);
    });
  };

  const submitDraft = (columnId: string) => {
    if (!board) return;
    const title = (drafts[columnId] ?? '').trim();
    if (!title) return;
    const { tasks } = addTask(allTasks, board, { title, columnId }, new Date().toISOString());
    setTasks(tasks);
    setDrafts((current) => ({ ...current, [columnId]: '' }));
  };

  const move = (taskId: string, columnId: string, index: number) => {
    if (!board) return;
    setTasks(moveTask(allTasks, board, taskId, columnId, index, new Date().toISOString()));
  };

  const handleDrop = (e: React.DragEvent, columnId: string, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverColumn(null);
    const taskId = e.dataTransfer.getData(DND_TYPE);
    if (taskId) move(taskId, columnId, index);
  };

  const mutedCls = 'text-ink-muted';
  const inputCls = `min-h-[34px] rounded-md border px-2 py-1 text-xs outline-none ${
    'border-line bg-white dark:bg-slate-950/60 text-ink-soft focus:border-sky-400 dark:focus:border-sky-500'
  }`;
  const btnCls = `min-h-[34px] flex items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
    'bg-slate-200/80 dark:bg-slate-800 text-ink-soft hover:bg-slate-300/80 dark:hover:bg-slate-700'
  }`;

  if (!board) {
    return (
      <div className={`h-full grid place-items-center p-8 bg-surface`}>
        <div className="max-w-sm text-center">
          <KanbanSquare className="w-10 h-10 mx-auto mb-3 text-accent-ink" />
          <h3 className="font-semibold">{t('tasks.noBoardYet')}</h3>
          <p className={`text-sm mt-1 ${mutedCls}`}>{t('tasks.noBoardHint')}</p>
          <button onClick={createBoard} className="mt-4 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-bold">{t('tasks.createBoard')}</button>
        </div>
      </div>
    );
  }

  const columns = sortedColumns(board);

  return (
    <div className="task-workspace h-full flex flex-col bg-surface">
      <div className={`p-3 space-y-2 border-b border-line`}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <KanbanSquare className="w-4 h-4 text-accent-ink" />
          {boards.length > 1 && <select value={board.id} onChange={(e) => setActiveBoardId(e.target.value)} className={`${inputCls} max-w-full font-semibold`} aria-label={t('tasks.selectBoard')} title={t('tasks.selectBoard')}>
            {boards.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.title}</option>)}
          </select>}
          <input value={board.title} onChange={(e) => renameBoard(e.target.value)} className={`${inputCls} w-44 font-semibold`} aria-label={t('tasks.boardName')} title={t('tasks.renameBoard')} />
          <button onClick={createBoard} className={btnCls}><Plus className="w-3.5 h-3.5" /> {t('tasks.newBoard')}</button>
          <button onClick={deleteBoard} className={`min-h-[34px] min-w-[34px] grid place-items-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger`} title={t('tasks.deleteBoard')} aria-label={t('tasks.deleteBoard')}><Trash2 className="w-4 h-4" /></button>
          <PdfExportButton onClick={() => { void exportPdf(); }} title={t('tasks.pdfTitle')} />
          {summary && (
            <span className={`ml-auto text-xs flex items-center flex-wrap gap-2 ${mutedCls}`}>
              {summary.total > 0 && <progress aria-label={t('tasks.boardCompletion')} value={summary.done} max={summary.total}
                className="w-24 h-2 accent-emerald-500" />}
              <span>{t('tasks.doneCount', { done: summary.done, total: summary.total })}</span>
              {summary.overdue > 0 && <span className="text-danger font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{t('tasks.overdueCount', { count: summary.overdue })}</span>}
              {summary.dueSoon > 0 && <span className="text-warn font-bold">{t('tasks.dueSoonCount', { count: summary.dueSoon })}</span>}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="relative flex-1 min-w-[140px]">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('tasks.searchPlaceholder')} className={`${inputCls} w-full !pl-7`} />
          </div>
          <select aria-label={t('tasks.filterByAssignee')} value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className={inputCls}>
            <option value="all">{t('tasks.everyone')}</option>
            <option value="unassigned">{t('tasks.unassigned')}</option>
            {people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}
          </select>
          <select aria-label={t('tasks.filterByLabel')} value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)} className={inputCls}>
            <option value="all">{t('tasks.allLabels')}</option>
            {labels.map((label) => <option key={label} value={label}>{label}</option>)}
          </select>
        </div>
      </div>

      {editingTask && (
        <div className="task-editor overflow-y-auto p-3">
          <TaskEditor
            task={editingTask}
            board={board}
            people={people}
            isLight={isLight}
            onChange={(updates) => setTasks(updateTask(allTasks, editingTask.id, updates))}
            onChecklistAdd={(text) => setTasks(addChecklistItem(allTasks, editingTask.id, text))}
            onChecklistToggle={(itemId) => setTasks(toggleChecklistItem(allTasks, editingTask.id, itemId))}
            onChecklistRemove={(itemId) => setTasks(removeChecklistItem(allTasks, editingTask.id, itemId))}
            onMove={(columnId) => move(editingTask.id, columnId, Number.MAX_SAFE_INTEGER)}
            onDelete={() => {
              setTasks(removeTask(allTasks, editingTask.id));
              setEditingTaskId(null);
            }}
            onClose={() => setEditingTaskId(null)}
          />
        </div>
      )}

      <div className="task-lanes flex-1 min-h-0 overflow-x-auto overflow-y-hidden p-3 custom-scrollbar">
        <div className="flex gap-3 h-full">
          {columns.map((column, columnIndex) => {
            const cards = tasksInColumn(visibleTasks, column.id);
            const isOver = dragOverColumn === column.id;
            return (
              <TaskLane
                column={column}
                count={cards.length}
                key={column.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverColumn(column.id);
                }}
                onDragLeave={() => setDragOverColumn((current) => (current === column.id ? null : current))}
                onDrop={(e) => handleDrop(e, column.id, Number.MAX_SAFE_INTEGER)}
                className={`task-lane flex flex-col rounded-xl border transition-colors ${
                  isOver ? 'border-sky-400 ring-2 ring-sky-400/30' : 'border-line bg-surface-sunken'
                }`}
              >
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-2 space-y-1.5"
                  role="group" aria-label={t('tasks.columnTasks', { column: columnLabel(t, column.title) })} tabIndex={0}>
                  {cards.map((task, index) => {
                    const overdue = isTaskOverdue(task, today);
                    const dueSoon = isTaskDueSoon(task, today);
                    const progress = checklistProgress(task);
                    const assignees = task.assigneeIds.map((id) => people.find((person) => person.id === id)).filter((p): p is NonNullable<typeof p> => !!p);
                    return (
                      <article
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(DND_TYPE, task.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverColumn(column.id);
                        }}
                        onDrop={(e) => handleDrop(e, column.id, index)}
                        onClick={() => setEditingTaskId(task.id)}
                        className={`rounded-xl border p-3 cursor-grab active:cursor-grabbing space-y-3 ${
                          editingTaskId === task.id ? 'border-sky-500 ring-1 ring-sky-500/40' : 'border-line bg-surface hover:border-line-strong'
                        } ${task.completedAt ? 'text-ink-muted' : ''}`}
                      >
                        <div className="flex items-start gap-1.5">
                          <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_DOT[task.priority ?? 'normal']}`} title={t('tasks.priorityTitle', { priority: t(PRIORITY_LABEL_KEYS[task.priority ?? 'normal']) })} />
                          <button type="button" className={`text-left text-sm font-semibold leading-snug flex-1 wrap-anywhere ${task.completedAt ? 'line-through' : ''}`}>{task.title}</button>
                        </div>
                        {(task.dueDate || progress.total > 0 || task.labels.length > 0 || assignees.length > 0) && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {task.dueDate && (
                              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                                overdue ? 'bg-danger-soft text-danger' : dueSoon ? 'bg-amber-500/15 text-warn' : 'bg-surface-muted text-ink-muted'
                              }`}>
                                <CalendarDays className="w-3 h-3" />{task.dueDate.slice(5)}
                              </span>
                            )}
                            {progress.total > 0 && (
                              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded flex items-center gap-1 ${progress.done === progress.total ? 'bg-emerald-500/15 text-ok' : 'bg-surface-muted text-ink-muted'}`}>
                                <CheckSquare className="w-3 h-3" />{progress.done}/{progress.total}
                              </span>
                            )}
                            {task.labels.map((label) => (
                              <span key={label} className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-700 dark:text-violet-300 flex items-center gap-0.5"><Tag className="w-2.5 h-2.5" />{label}</span>
                            ))}
                            {assignees.length > 0 && (
                              <span className="ml-auto flex -space-x-1">
                                {assignees.slice(0, 3).map((person) => (
                                  <span key={person.id} title={person.displayName} className="w-5 h-5 rounded-full bg-sky-500/20 text-accent-ink text-[10px] font-black grid place-items-center border border-white dark:border-slate-900">
                                    {personInitials(person)}
                                  </span>
                                ))}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (columns[columnIndex - 1]) move(task.id, columns[columnIndex - 1].id, Number.MAX_SAFE_INTEGER);
                            }}
                            disabled={columnIndex === 0}
                            className={`p-0.5 rounded disabled:opacity-20 ${mutedCls}`}
                            title={t('tasks.movePrevious')}
                            aria-label={t('tasks.movePrevious')}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (columns[columnIndex + 1]) move(task.id, columns[columnIndex + 1].id, Number.MAX_SAFE_INTEGER);
                            }}
                            disabled={columnIndex === columns.length - 1}
                            className={`p-0.5 rounded disabled:opacity-20 ${mutedCls}`}
                            title={t('tasks.moveNext')}
                            aria-label={t('tasks.moveNext')}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitDraft(column.id);
                  }}
                  className="shrink-0 p-2 flex items-center gap-1 border-t border-line"
                >
                  <input
                    value={drafts[column.id] ?? ''}
                    onChange={(e) => setDrafts((current) => ({ ...current, [column.id]: e.target.value }))}
                    placeholder={t('tasks.addTaskPlaceholder')}
                    aria-label={t('tasks.addTaskTo', { column: columnLabel(t, column.title) })}
                    className={`${inputCls} flex-1 min-w-0 !min-h-[30px]`}
                  />
                  <button type="submit" disabled={!(drafts[column.id] ?? '').trim()} className="min-h-[30px] px-2 rounded-md bg-accent text-white disabled:opacity-40" title={t('tasks.addTask')} aria-label={t('tasks.addTask')}>
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>
              </TaskLane>
            );
          })}
        </div>
      </div>
    </div>
  );
};
