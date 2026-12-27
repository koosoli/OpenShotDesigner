/**
 * Inspector column for the technical connections workspace: edits whatever
 * is selected on the canvas (device or cable), and always offers the
 * add-device palette. Selection is owned by the panel so switching to the
 * patch list and back keeps the context.
 */
import React from 'react';
import { MousePointer2 } from 'lucide-react';
import {
  findDevice,
  type ConnectionDiagram,
} from '../../domain/connections';
import type { ConnectionSelection } from './selection';
import { DeviceEditor } from './DeviceEditor';
import { CableEditor } from './CableEditor';
import { AddDevicePalette } from './AddDevicePalette';
import { useLanguage } from '../../i18n/LanguageContext';

interface DiagramInspectorProps {
  diagram: ConnectionDiagram;
  selection: ConnectionSelection;
  onSelect: (selection: ConnectionSelection) => void;
}

export const DiagramInspector: React.FC<DiagramInspectorProps> = ({
  diagram,
  selection,
  onSelect,
}) => {
  const { t } = useLanguage();
  const selectedDevice = selection?.type === 'device' ? findDevice(diagram, selection.id) : undefined;
  const selectedCable = selection?.type === 'cable'
    ? diagram.cables.find((cable) => cable.id === selection.id)
    : undefined;

  return (
    <aside
      aria-label={t('conn.diagramInspector')}
      className="rounded-xl border border-line bg-surface p-3 space-y-3 min-w-0"
    >
      {selectedDevice ? (
        <DeviceEditor
          key={selectedDevice.id}
          diagram={diagram}
          device={selectedDevice}
          onDeleted={() => onSelect(null)}
        />
      ) : selectedCable ? (
        <CableEditor
          key={selectedCable.id}
          diagram={diagram}
          cable={selectedCable}
          onDeleted={() => onSelect(null)}
        />
      ) : (
        <div className="flex items-start gap-2 text-[11px] leading-relaxed text-ink-muted">
          <MousePointer2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <p>
            {t('conn.selectToEdit')}
          </p>
        </div>
      )}

      <div className="pt-3 border-t border-line">
        <AddDevicePalette
          diagram={diagram}
          onAdded={(deviceId) => onSelect({ type: 'device', id: deviceId })}
        />
      </div>
    </aside>
  );
};
