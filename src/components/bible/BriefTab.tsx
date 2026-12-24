import React, { useState } from 'react';
import { CheckCircle2, Plus, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { applyBriefChange, approveConcept, normalizeHexColor } from '../../domain/client/bibleBrief';
import type { ProjectBrief } from '../../domain/client/types';
import { button, control, Field, heading, primaryButton } from './fields';
import { useBibleWrites } from './useBibleWrites';

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const BriefTab: React.FC = () => {
  const { project } = useFloorPlan();
  const { write } = useBibleWrites();
  const brief = project.brief ?? {};
  const colors = brief.brandColors ?? [];
  const [hex, setHex] = useState('');
  const [approving, setApproving] = useState(false);
  const hasConcept = !!brief.concept?.trim();

  const edit = (patch: Partial<ProjectBrief>, what: string) =>
    write((latest) => ({ brief: applyBriefChange(latest.brief, patch) }), `Edit brief ${what}`);

  const setContact = (contactName: string) =>
    edit({ contactName, contactPersonId: project.people?.find((person) => person.displayName === contactName)?.id }, 'contact');

  const addColor = () => {
    const color = normalizeHexColor(hex);
    if (!color) return;
    if (!colors.includes(color)) edit({ brandColors: [...colors, color] }, 'brand colours');
    setHex('');
  };

  const approve = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = approveConcept(brief, { by: String(data.get('by')), date: String(data.get('date')), note: String(data.get('note')) });
    if (!next) return;
    write(() => ({ brief: next }), `Concept approved by ${next.approval?.by}`);
    setApproving(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="grid gap-3 @lg:grid-cols-2">
        <Field label="Client" value={brief.client} onCommit={(client) => edit({ client }, 'client')} />
        <Field label="Contact" value={brief.contactName} list="bible-contacts" onCommit={setContact} />
        <datalist id="bible-contacts">
          {(project.people ?? []).map((person) => <option key={person.id} value={person.displayName} />)}
        </datalist>
      </div>
      <Field label="Goal" rows={2} value={brief.goal} placeholder="What should this film achieve?" onCommit={(goal) => edit({ goal }, 'goal')} />
      <Field label="Audience" rows={2} value={brief.audience} placeholder="Who is it for?" onCommit={(audience) => edit({ audience }, 'audience')} />
      <Field label="Key message" rows={2} value={brief.keyMessage} placeholder="The one thing they should remember" onCommit={(keyMessage) => edit({ keyMessage }, 'key message')} />

      <section aria-label="Concept" className="rounded-xl border border-line-strong p-3">
        <Field label="Concept" rows={6} value={brief.concept} onCommit={(concept) => edit({ concept }, 'concept')} />
        {brief.approval ? (
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0 flex-1 text-sm text-ink">
              <p role="status">Approved by <strong>{brief.approval.by}</strong> on {brief.approval.date}</p>
              {brief.approval.note && <p className="text-xs text-ink-muted wrap-anywhere">{brief.approval.note}</p>}
              <p className="text-[11px] text-ink-muted">Changing the concept clears this approval.</p>
            </div>
            <button type="button" className={button} onClick={() => edit({ approval: undefined }, 'approval')}>Withdraw</button>
          </div>
        ) : approving && hasConcept ? (
          <form onSubmit={approve} className="mt-2 grid gap-2 @lg:grid-cols-2">
            <label><span className={heading}>Approved by</span><input name="by" required autoFocus defaultValue={brief.contactName ?? brief.client ?? ''} className={`${control} mt-1`} /></label>
            <label><span className={heading}>Date</span><input name="date" type="date" required defaultValue={today()} className={`${control} mt-1`} /></label>
            <label className="@lg:col-span-2"><span className={heading}>Note</span><input name="note" placeholder="Email, call, meeting…" className={`${control} mt-1`} /></label>
            <div className="flex gap-2">
              <button type="submit" className={primaryButton}>Record approval</button>
              <button type="button" className={button} onClick={() => setApproving(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <button type="button" className={`${button} mt-2`} disabled={!hasConcept} title={hasConcept ? undefined : 'Write the concept first'} onClick={() => setApproving(true)}>
            <CheckCircle2 className="size-3.5" /> Mark concept as approved
          </button>
        )}
      </section>

      <Field label="Delivery date" type="date" value={brief.deliveryDate} onCommit={(deliveryDate) => edit({ deliveryDate }, 'delivery date')} />

      <section aria-label="Brand colours">
        <h4 className={heading}>Brand colours</h4>
        <ul className="mt-1 flex flex-wrap gap-2">
          {colors.map((color) => (
            <li key={color} className="flex items-center gap-2 rounded-lg border border-line p-1.5 text-xs text-ink">
              <span aria-hidden="true" className="size-6 rounded border border-line-strong" style={{ backgroundColor: color }} />
              <span className="font-mono">{color}</span>
              <button type="button" aria-label={`Remove colour ${color}`} className="text-ink-muted hover:text-rose-500" onClick={() => edit({ brandColors: colors.filter((item) => item !== color) }, 'brand colours')}><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input type="color" aria-label="Pick colour" value={normalizeHexColor(hex) ?? '#000000'} onChange={(event) => setHex(event.target.value)} className="h-8 w-10 rounded border border-line bg-field" />
          <input aria-label="Hex colour" value={hex} placeholder="#1a2b3c" onChange={(event) => setHex(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addColor(); }} className={`${control} !w-28 font-mono`} />
          <button type="button" className={button} disabled={!normalizeHexColor(hex)} onClick={addColor}><Plus className="size-3.5" /> Add colour</button>
        </div>
      </section>
    </div>
  );
};
