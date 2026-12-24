import React, { useState } from 'react';
import { DeliverablesTab } from './DeliverablesTab';
import { OnCameraTab } from './OnCameraTab';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';

const TABS = [
  { id: 'deliverables', label: 'Deliverables', Content: DeliverablesTab },
  { id: 'onCamera', label: 'On camera', Content: OnCameraTab },
] as const;

export const DeliveryPanel: React.FC = () => {
  const [active, setActive] = useState(0);
  const { id, Content } = TABS[active];

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const next = (active + step + TABS.length) % TABS.length;
    setActive(next);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  const { openExportModal } = useWorkspaceUI();

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface text-ink">
      <div className="flex items-center gap-2 border-b border-line px-3 pt-2">
      <div role="tablist" aria-label="Delivery" tabIndex={-1} onKeyDown={onKeyDown} className="flex min-w-0 flex-1 gap-1">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            id={`delivery-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls="delivery-tabpanel"
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            className={`border-b-2 px-3 py-2 text-xs font-semibold ${index === active ? 'border-accent text-accent-ink' : 'border-transparent text-ink-muted hover:text-ink'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <PdfExportButton onClick={() => openExportModal('delivery')} title="Print deliverables and release status" className="mb-1" />
      </div>
      <div id="delivery-tabpanel" role="tabpanel" aria-labelledby={`delivery-tab-${id}`} className="min-h-0 flex-1 overflow-auto p-3">
        <Content />
      </div>
    </div>
  );
};
