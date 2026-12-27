import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { filterScenes, type SceneIndexEntry } from '../../domain/script/sceneIndex';
import { STRIP_COLORS } from '../../domain/scheduling/stripboardPrint';
import { useLanguage } from '../../i18n/LanguageContext';
import { stripToneDisplay } from './displayLabels';

/** The heading elements of the two script views, in document order. */
export const sceneSelector = (lineId: string): string =>
  `[data-scene-row="${CSS.escape(lineId)}"], [data-line-id="${CSS.escape(lineId)}"]`;

/**
 * The scene the reader is in: the last heading at or above the top of the
 * scroll area. Binary search, so a scroll frame stays cheap at 500+ scenes.
 */
export const useCurrentScene = (
  scrollRef: React.RefObject<HTMLDivElement | null>,
  scenes: readonly SceneIndexEntry[],
  viewKey: string,
): string | null => {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !scenes.length) return;
    let elements: Array<HTMLElement | null> = [];
    let frame = 0;
    const update = () => {
      if (!elements.length || elements.some((element) => !element?.isConnected)) {
        const found = new Map<string, HTMLElement>();
        container.querySelectorAll<HTMLElement>('[data-scene-row], [data-line-id]').forEach((element) => {
          found.set(element.dataset.sceneRow ?? element.dataset.lineId ?? '', element);
        });
        elements = scenes.map((scene) => found.get(scene.id) ?? null);
      }
      const limit = container.getBoundingClientRect().top + 48;
      let low = 0;
      let high = scenes.length - 1;
      let best = 0;
      while (low <= high) {
        const middle = (low + high) >> 1;
        const element = elements[middle];
        if (element && element.getBoundingClientRect().top <= limit) {
          best = middle;
          low = middle + 1;
        } else high = middle - 1;
      }
      setCurrent(scenes[best].id);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    schedule();
    container.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('scroll', schedule);
    };
  }, [scrollRef, scenes, viewKey]);
  return current;
};

interface SceneNavigatorProps {
  scenes: SceneIndexEntry[];
  currentId: string | null;
  /** Narrow panel: the list floats over the script and closes on a jump. */
  drawer: boolean;
  /** Changes whenever the filter should take the keyboard. */
  focusRequest: number;
  onJump: (id: string) => void;
  onClose: () => void;
}

export const SceneNavigator: React.FC<SceneNavigatorProps> = ({ scenes, currentId, drawer, focusRequest, onJump, onClose }) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const shown = useMemo(() => filterScenes(scenes, query), [scenes, query]);
  const active = shown.find((scene) => scene.id === activeId)
    ?? (query ? shown[0] : shown.find((scene) => scene.id === currentId) ?? shown[0]);

  useEffect(() => {
    if (focusRequest > 0) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [focusRequest]);

  // Keep the current scene (or the keyboard's choice) in sight, scrolling the list only.
  const inSight = activeId ?? currentId;
  useEffect(() => {
    const list = listRef.current;
    const item = inSight ? list?.querySelector<HTMLElement>(`[data-nav-scene="${CSS.escape(inSight)}"]`) : null;
    if (!list || !item) return;
    const box = list.getBoundingClientRect();
    const rect = item.getBoundingClientRect();
    if (rect.top < box.top) list.scrollTop -= box.top - rect.top + 24;
    else if (rect.bottom > box.bottom) list.scrollTop += rect.bottom - box.bottom + 24;
  }, [inSight]);

  const jump = (id: string) => {
    setActiveId(null);
    onJump(id);
    if (drawer) onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const index = active ? shown.indexOf(active) : -1;
    const moves: Record<string, number> = {
      ArrowDown: index + 1, ArrowUp: index - 1, PageDown: index + 10, PageUp: index - 10,
    };
    if (event.key in moves) {
      event.preventDefault();
      const next = shown[Math.max(0, Math.min(shown.length - 1, moves[event.key]))];
      if (next) setActiveId(next.id);
    } else if (event.key === 'Enter' && active) {
      event.preventDefault();
      jump(active.id);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (query) setQuery('');
      else onClose();
    }
  };

  return (
    <>
      {drawer && <div className="absolute inset-0 z-30 bg-black/40" onClick={onClose} aria-hidden />}
      <nav
        aria-label={t('script.scenes')}
        className={`flex flex-col min-h-0 border-r border-line bg-surface ${drawer ? 'absolute inset-y-0 left-0 z-40 w-72 max-w-[85%] shadow-2xl' : 'w-60 flex-shrink-0'}`}
      >
        <div className="flex items-center gap-1 p-1.5 border-b border-line">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-ink-muted" aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveId(null);
              }}
              onKeyDown={onKeyDown}
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={active ? `${listId}-${active.id}` : undefined}
              aria-label={t('script.filterScenes')}
              placeholder={t('script.filterCountScenes', { count: scenes.length })}
              className="w-full rounded-lg border border-line-strong bg-field text-ink pl-7 pr-2 py-1 text-[11px]"
            />
          </div>
          <button type="button" onClick={onClose} aria-label={t('script.closeTheSceneList')} title={t('script.closeCtrlGReopens')} className="p-1 rounded text-ink-muted hover:text-ink hover:bg-surface-hover">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <ul ref={listRef} id={listId} role="listbox" aria-label={t('script.scenesInScriptOrder')} className="flex-1 overflow-y-auto custom-scrollbar">
          {shown.map((scene) => {
            const current = scene.id === currentId;
            const tone = STRIP_COLORS[scene.colorKey];
            return (
              <li
                key={scene.id}
                id={`${listId}-${scene.id}`}
                data-nav-scene={scene.id}
                role="option"
                aria-selected={scene === active}
                aria-current={current ? 'location' : undefined}
                onClick={() => jump(scene.id)}
                className={`flex items-stretch gap-2 pr-2 cursor-pointer border-b border-line/60 ${current ? 'bg-accent/15' : 'hover:bg-surface-hover'} ${scene === active ? 'ring-1 ring-inset ring-accent' : ''}`}
                style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 40px' }}
              >
                <span className="w-1.5 flex-shrink-0" style={{ backgroundColor: tone.border }} title={stripToneDisplay(t, scene.colorKey)} />
                <span className="w-7 flex-shrink-0 py-1 text-[11px] font-mono font-bold text-ink-muted">{scene.number}</span>
                <span className="flex-1 min-w-0 py-1">
                  <span className={`block truncate text-[11px] font-semibold uppercase ${scene.omitted ? 'line-through opacity-50' : ''}`} title={scene.heading}>
                    {scene.heading || t('script.untitledScene')}
                  </span>
                  <span className="block text-[10px] text-ink-muted">
                    {t('script.pPage', { page: scene.page })} · {scene.omitted ? t('script.omitted') : t('top.shotsCount', { count: scene.shotCount })}
                  </span>
                </span>
              </li>
            );
          })}
          {shown.length === 0 && <li className="p-3 text-[11px] text-ink-muted">{t('script.noSceneMatchesQuery', { query })}</li>}
        </ul>
      </nav>
    </>
  );
};
