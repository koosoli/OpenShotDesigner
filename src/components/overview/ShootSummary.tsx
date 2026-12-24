import React, { useState } from 'react';
import type { RightTab } from '../../context/WorkspaceUIContext';
import type { ReleaseStatus } from '../../domain/client/types';
import { RELEASE_LABELS, type Overview, type ShootBucket, type ShootCounts, type ShootProgress } from '../../domain/workspace/overview';

const buckets: ReadonlyArray<{ id: ShootBucket; label: string; colour: string }> = [
  { id: 'shot', label: 'shot', colour: 'bg-emerald-500' },
  { id: 'cut', label: 'cut', colour: 'bg-rose-400' },
  { id: 'skipped', label: 'skipped', colour: 'bg-amber-500' },
  { id: 'planned', label: 'planned on a day', colour: 'bg-sky-500' },
  { id: 'unplanned', label: 'not planned', colour: 'bg-slate-400/40' },
];

const Bar: React.FC<{ counts: ShootCounts }> = ({ counts }) => (
  <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-surface-sunken">
    {counts.total > 0 && buckets.map((bucket) => (
      <div key={bucket.id} className={bucket.colour} style={{ width: `${(counts[bucket.id] / counts.total) * 100}%` }} />
    ))}
  </div>
);

/** Cut shots are no longer owed, so they leave the denominator. */
const doneText = (counts: ShootCounts) => `${counts.shot} of ${counts.total - counts.cut} done`;

const ShootProgressCard: React.FC<{ shoot: ShootProgress; onOpen: () => void }> = ({ shoot, onOpen }) => {
  const [perScene, setPerScene] = useState(false);
  return (
    <section aria-label="Progress of the shoot" className="rounded-xl border border-line bg-surface p-3">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold">Progress of the shoot</h3>
        <p className="text-sm tabular-nums">{shoot.total ? doneText(shoot) : 'No shots planned yet.'}</p>
        <span className="ml-auto flex gap-3">
          {shoot.scenes.length > 0 && (
            <button type="button" className={linkButton} aria-expanded={perScene} onClick={() => setPerScene(!perScene)}>Per scene</button>
          )}
          <button type="button" className={linkButton} onClick={onOpen}>Open shot list</button>
        </span>
      </div>
      <Bar counts={shoot} />
      <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        {buckets.map((bucket) => (
          <li key={bucket.id} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2 rounded-full ${bucket.colour}`} />
            <span className="tabular-nums text-ink">{shoot[bucket.id]}</span> {bucket.label}
          </li>
        ))}
        <li className="flex items-center gap-1.5" title="Still to shoot after every day they were planned on. Also counted as skipped or planned.">
          <span className={shoot.overdue ? 'rounded bg-amber-400 px-1.5 font-semibold text-amber-950' : ''}>overdue</span>
          <span className="tabular-nums text-ink">{shoot.overdue}</span>
        </li>
      </ul>
      {perScene && (
        <ul className="mt-3 grid gap-x-6 gap-y-2 border-t border-line pt-3 @2xl:grid-cols-2">
          {shoot.scenes.map((scene) => (
            <li key={scene.sceneNumber} className="text-xs">
              <p className="mb-1 flex flex-wrap justify-between gap-x-2">
                <span className="font-semibold">Scene {scene.sceneNumber || '—'}</span>
                <span className="tabular-nums text-ink-muted">
                  {doneText(scene)}
                  {buckets.filter((bucket) => bucket.id !== 'shot' && scene[bucket.id] > 0).map((bucket) => ` · ${scene[bucket.id]} ${bucket.label}`)}
                  {scene.overdue > 0 && ` · ${scene.overdue} overdue`}
                </span>
              </p>
              <Bar counts={scene} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const releaseColours: Record<ReleaseStatus, string> = {
  signed: 'bg-emerald-500',
  notice: 'bg-sky-500',
  requested: 'bg-amber-500',
  missing: 'bg-rose-500',
  not_needed: 'bg-slate-400',
};

const linkButton = 'text-xs font-semibold text-accent-ink hover:underline';

const Card: React.FC<{ title: string; action: string; onAction: () => void; children: React.ReactNode }> = ({ title, action, onAction, children }) => (
  <section aria-label={title} className="rounded-xl border border-line bg-surface p-3">
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <button type="button" className={linkButton} onClick={onAction}>{action}</button>
    </div>
    {children}
  </section>
);

interface Props {
  overview: Overview;
  client: boolean;
  onOpen: (tab: RightTab) => void;
}

export const ShootSummary: React.FC<Props> = ({ overview, client, onOpen }) => {
  const { shoot, openThreads, onCamera, upcomingDay, overdueTasks } = overview;

  return (
    <div className="flex flex-col gap-3">
      {shoot.total > 0 && <ShootProgressCard shoot={shoot} onOpen={() => onOpen('shots')} />}

      <div className="grid gap-3 @2xl:grid-cols-2">
        <Card title="Next shoot day" action="Open schedule" onAction={() => onOpen('schedule')}>
          {upcomingDay ? (
            <p className="text-xs">
              <span className="font-semibold">{upcomingDay.name}</span>
              <span className="text-ink-muted"> · {new Date(`${upcomingDay.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span className="text-ink-muted">{upcomingDay.crewCall ? ` · crew call ${upcomingDay.crewCall}` : ' · no crew call yet'}</span>
            </p>
          ) : <p className="text-xs text-ink-muted">No upcoming shoot day is dated.</p>}
        </Card>

        {overdueTasks.length > 0 && <Card title={`Overdue tasks (${overdueTasks.length})`} action="Open task board" onAction={() => onOpen('tasks')}>
            <ul className="space-y-1 text-xs">
              {overdueTasks.slice(0, 4).map((task) => (
                <li key={task.id} className="flex justify-between gap-2"><span className="truncate">{task.title}</span><span className="shrink-0 text-rose-600 dark:text-rose-400">due {task.dueDate}</span></li>
              ))}
              {overdueTasks.length > 4 && <li className="text-ink-muted">and {overdueTasks.length - 4} more</li>}
            </ul>
        </Card>}

        {openThreads.length > 0 && (
          <Card title={`Open story threads (${openThreads.length})`} action="Open story" onAction={() => onOpen('story')}>
              <ul className="space-y-1 text-xs">
                {openThreads.slice(0, 4).map((beat) => <li key={beat.id} className="truncate">{beat.title || 'Untitled beat'}</li>)}
                {openThreads.length > 4 && <li className="text-ink-muted">and {openThreads.length - 4} more</li>}
              </ul>
          </Card>
        )}

        {(client || onCamera.length > 0) && (
          <Card title="On camera" action="Manage releases" onAction={() => onOpen('delivery')}>
            {onCamera.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {onCamera.map((person) => (
                  <li key={person.id}>
                    <button type="button" onClick={() => onOpen('delivery')} title={[person.role, person.organisation].filter(Boolean).join(' · ')} className="flex items-center gap-1.5 rounded-full border border-line-strong px-2.5 py-1 text-xs hover:bg-surface-hover">
                      <span aria-hidden="true" className={`size-2 rounded-full ${releaseColours[person.release]}`} />
                      <span className="font-semibold">{person.name}</span>
                      <span className="text-ink-muted">{RELEASE_LABELS[person.release]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-ink-muted">Add the people who appear, to track their releases.</p>}
          </Card>
        )}
      </div>
    </div>
  );
};
