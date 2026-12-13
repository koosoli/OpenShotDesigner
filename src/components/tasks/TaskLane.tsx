import { useId, useState, type ComponentPropsWithoutRef } from 'react';
import { CheckSquare, ChevronDown } from 'lucide-react';
import type { TaskColumn } from '../../domain/tasks';

/** Keep the header, scrolling list and composer in the same flex container. */
export function TaskLane({ column, count, children, ...props }: ComponentPropsWithoutRef<'section'> & {
  column: TaskColumn;
  count: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const heading = useId();
  return (
    <section {...props} aria-labelledby={heading}>
      <button type="button" className="task-lane-heading flex items-center gap-1.5 text-sm font-semibold"
        aria-expanded={expanded} onClick={() => setExpanded(open => !open)}>
        {column.isDone && <CheckSquare className="size-3.5 text-ok" />}
        <span id={heading}>{column.title}</span>
        <span className="ml-auto rounded-full bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink-muted">{count}</span>
        <ChevronDown className={`size-4 text-ink-muted ${expanded ? '' : '-rotate-90'}`} />
      </button>
      {expanded && children}
    </section>
  );
}
