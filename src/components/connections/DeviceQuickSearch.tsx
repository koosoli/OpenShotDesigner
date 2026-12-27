/**
 * Shift+Space device search for the connection diagram. Type to filter the
 * device kinds (by name, kind or port signal), arrow keys to move, Enter to
 * add the device where the viewport is looking, Escape to close.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  CONNECTION_DEVICE_KINDS,
  DEVICE_KIND_LABELS,
  DEVICE_KIND_PRESETS,
  SIGNAL_TYPE_META,
  type ConnectionDeviceKind,
} from '../../domain/connections';
import { useLanguage } from '../../i18n/LanguageContext';
import { deviceKindLabel } from './labels';

interface Entry { kind: ConnectionDeviceKind; label: string; haystack: string; summary: string }

const ENTRIES: Entry[] = CONNECTION_DEVICE_KINDS.map((kind) => {
  const preset = DEVICE_KIND_PRESETS[kind];
  const signals = [...new Set(preset.ports.map((port) => SIGNAL_TYPE_META[port.signalType].short))];
  const label = DEVICE_KIND_LABELS[kind];
  return {
    kind, label, summary: signals.join(' · '),
    haystack: [label, kind, preset.label(1), ...preset.ports.map((port) => port.name), ...signals].join(' ').toLowerCase(),
  };
});

export const searchDeviceKinds = (query: string): Entry[] => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return ENTRIES;
  return ENTRIES.filter((entry) => terms.every((term) => entry.haystack.includes(term)))
    .sort((a, b) => Number(b.label.toLowerCase().startsWith(terms[0])) - Number(a.label.toLowerCase().startsWith(terms[0])));
};

export const DeviceQuickSearch: React.FC<{
  onAdd: (kind: ConnectionDeviceKind) => void;
  onClose: () => void;
}> = ({ onAdd, onClose }) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchDeviceKinds(query), [query]);
  useEffect(() => inputRef.current?.focus(), []);
  const choose = (entry: Entry | undefined) => { if (entry) { onAdd(entry.kind); onClose(); } };

  return (
    <div role="dialog" aria-label={t('conn.addDeviceSearch')}
      className="absolute left-1/2 top-3 z-20 w-[min(26rem,92%)] -translate-x-1/2 rounded-xl border border-line bg-surface shadow-lg">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Search className="h-4 w-4 shrink-0 text-ink-muted" />
        <input ref={inputRef} value={query} aria-label={t('conn.searchDevicesToAdd')}
          placeholder={t('conn.searchDevicesPlaceholder')}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          onChange={(event) => { setQuery(event.target.value); setIndex(0); }}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === 'Escape') { event.preventDefault(); onClose(); }
            else if (event.key === 'ArrowDown') { event.preventDefault(); setIndex((i) => Math.min(results.length - 1, i + 1)); }
            else if (event.key === 'ArrowUp') { event.preventDefault(); setIndex((i) => Math.max(0, i - 1)); }
            else if (event.key === 'Enter') { event.preventDefault(); choose(results[Math.min(index, results.length - 1)]); }
          }} />
      </div>
      <ul role="listbox" aria-label={t('conn.matchingDevices')} className="max-h-64 overflow-auto p-1">
        {results.length === 0 && <li className="px-3 py-2 text-xs text-ink-muted">{t('conn.noMatchingDeviceType')}</li>}
        {results.map((entry, i) => (
          <li key={entry.kind} role="option" aria-selected={i === index}>
            <button type="button" onMouseEnter={() => setIndex(i)} onClick={() => choose(entry)}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-xs ${i === index ? 'bg-accent-soft text-accent-ink' : 'hover:bg-surface-hover'}`}>
              <span className="font-medium">{deviceKindLabel(t, entry.kind)}</span>
              <span className="truncate text-[10px] text-ink-muted">{entry.summary}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-3 py-1 text-[10px] text-ink-muted">{t('conn.quickSearchHint')}</p>
    </div>
  );
};
