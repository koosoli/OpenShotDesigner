import React, { useEffect, useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Open or close the keyboard-shortcut sheet from anywhere (a button, a command, the ? key). */
export const toggleShortcutSheet = (): void => {
  window.dispatchEvent(new CustomEvent('osd:toggle-shortcuts'));
};

const GROUPS: Array<{ groupKey: I18nKey; items: Array<[string, I18nKey]> }> = [
  {
    groupKey: 'shortcut.anywhere',
    items: [
      ['Shift + Space / Ctrl + K', 'shortcut.d.quickSearch'],
      ['?', 'shortcut.d.toggleSheet'],
      ['Ctrl/Cmd + Z', 'shortcut.d.undo'],
      ['Ctrl/Cmd + Shift + Z / Ctrl + Y', 'shortcut.d.redo'],
      ['Esc', 'shortcut.d.closeMenu'],
      ['↑ ↓ Home End', 'shortcut.d.moveMenu'],
    ],
  },
  {
    groupKey: 'shortcut.floorPlanTools',
    items: [
      ['V', 'shortcut.d.selectMove'],
      ['H', 'shortcut.d.pan'],
      ['A', 'shortcut.d.actor'],
      ['C', 'shortcut.d.cameraShot'],
      ['L', 'shortcut.d.lightLock'],
      ['W', 'shortcut.d.wallRoom'],
      ['D · N', 'shortcut.d.doorWindow'],
      ['P · E · U · F', 'shortcut.d.propsEtc'],
      ['S · T · R', 'shortcut.d.shapeEtc'],
      ['M · G · K', 'shortcut.d.measureEtc'],
      ['X · B', 'shortcut.d.textPen'],
    ],
  },
  {
    groupKey: 'shortcut.selectionEditing',
    items: [
      ['Del / Backspace', 'shortcut.d.deleteSelection'],
      ['Shift + Click', 'shortcut.d.addSelection'],
      ['Ctrl/Cmd + D', 'common.duplicate'],
      ['Ctrl/Cmd + C · V', 'shortcut.d.copyPaste'],
      ['shortcut.k.arrowKeys', 'shortcut.d.nudge'],
      ['Esc', 'shortcut.d.deselect'],
    ],
  },
  {
    groupKey: 'shortcut.drawing',
    items: [
      ['Enter', 'shortcut.d.finishChain'],
      ['shortcut.k.holdShift', 'shortcut.d.snapAngles'],
      ['shortcut.k.holdAlt', 'shortcut.d.snapOff'],
    ],
  },
  {
    groupKey: 'shortcut.canvas',
    items: [
      ['shortcut.k.holdSpace', 'shortcut.d.pan'],
      ['shortcut.k.wheel', 'shortcut.d.zoomCursor'],
      ['shortcut.k.twoFinger', 'shortcut.d.pan'],
    ],
  },
  {
    groupKey: 'shortcut.screenplayEditor',
    items: [
      ['shortcut.k.enterEnd', 'shortcut.d.nextElement'],
      ['shortcut.k.enterMid', 'shortcut.d.splitLine'],
      ['shortcut.k.enterEmpty', 'shortcut.d.elementList'],
      ['shortcut.k.tabEnd', 'shortcut.d.newCharacter'],
      ['shortcut.k.tabEmpty', 'shortcut.d.changeKind'],
      ['shortcut.k.intExt', 'shortcut.d.sceneHeading'],
      ['shortcut.k.ctrlShiftS', 'shortcut.d.makeShot'],
      ['shortcut.k.ctrlG', 'shortcut.d.sceneList'],
      ['shortcut.k.ctrlDChar', 'shortcut.d.dualDialogue'],
      ['↑ ↓', 'shortcut.d.prevNextLine'],
      ['shortcut.k.backspaceEmpty', 'shortcut.d.removeLine'],
      ['shortcut.k.pickKeys', 'shortcut.d.pickSuggestion'],
      ['shortcut.k.altArrows', 'shortcut.d.headingIntExt'],
      ['shortcut.k.altShiftArrows', 'shortcut.d.headingTime'],
      ['shortcut.k.startEnd', 'shortcut.d.headingPicker'],
      ['shortcut.k.paren', 'shortcut.d.cueExtensions'],
    ],
  },
];

/**
 * Every keyboard shortcut on one sheet, opened with ? anywhere outside a text
 * field, from the navbar keyboard button, or from Quick Search.
 */
export const ShortcutSheet: React.FC = () => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setOpen((value) => !value);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== '?' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (target instanceof HTMLElement && target.isContentEditable) return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    window.addEventListener('osd:toggle-shortcuts', toggle);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('osd:toggle-shortcuts', toggle);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onPointerDown={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('left.shortcuts')}
        onPointerDown={(event) => event.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-surface border border-line text-ink rounded-2xl shadow-2xl p-5 custom-scrollbar"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-line">
          <h2 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-accent" /> {t('left.shortcuts')}
          </h2>
          <button type="button" onClick={() => setOpen(false)} aria-label={t('shortcut.close')} className="p-1 rounded text-ink-muted hover:text-ink hover:bg-surface-hover">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 text-[11px]">
          {GROUPS.map(({ groupKey, items }) => (
            <section key={groupKey}>
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-accent-ink mb-1">{t(groupKey)}</h3>
              <div className="space-y-1">
                {items.map(([key, descriptionKey]) => (
                  <div key={key + descriptionKey} className="flex items-center justify-between gap-3">
                    <kbd className="px-1.5 py-0.5 rounded bg-surface-muted border border-line font-mono text-[10px] whitespace-nowrap">{key.startsWith('shortcut.k.') ? t(key as I18nKey) : key}</kbd>
                    <span className="text-ink-muted text-right">{t(descriptionKey)}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
