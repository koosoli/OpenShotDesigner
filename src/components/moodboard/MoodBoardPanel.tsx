import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  ImageOff,
  Images,
  LayoutGrid,
  Link2,
  Palette,
  Plus,
  Rows3,
  Trash2,
  X,
} from 'lucide-react';
import { updateMoodBoardsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { MoodBoard, MoodBoardCard, MoodBoardCardLayout } from '../../domain/moodboard';
import {
  addCard,
  addSection,
  autoArrangeCollage,
  bringCardToFront,
  collageCanvasHeight,
  createBoard,
  moveCard,
  setCardLayout,
} from '../../domain/moodboard';
import { createId } from '../../domain/ids';
import { useMoodboardImageSrcs, moodboardAssetStore } from './moodboardAssets';
import { CollageFreeform, CollageGrid } from './MoodboardCollage';
import { extractBoardPalette } from './paletteClient';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display labels for linked-entity kinds; stored values stay untouched. */
const LINK_KIND_LABEL_KEYS: Record<LinkKind, I18nKey> = {
  project: 'moodboard.linkKind.project',
  character: 'moodboard.linkKind.character',
  location: 'moodboard.linkKind.location',
  script_scene: 'moodboard.linkKind.scriptScene',
  setup: 'moodboard.linkKind.setup',
  shot: 'moodboard.linkKind.shot',
};

type LinkKind = NonNullable<MoodBoardCard['linkedEntity']>['kind'];

const LINK_KINDS: LinkKind[] = ['project', 'character', 'location', 'script_scene', 'setup', 'shot'];

const useAssetObjectUrl = (assetId?: string): string | null => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!assetId) {
      setUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    moodboardAssetStore
      .get(assetId)
      .then((blob) => {
        if (!blob || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId]);
  return url;
};

const CardThumb: React.FC<{ card: MoodBoardCard; isLight: boolean }> = ({ card, isLight: _isLight }) => {
  const { t } = useLanguage();
  const objectUrl = useAssetObjectUrl(card.assetId);
  const src = objectUrl ?? (card.sourceUrl ? card.sourceUrl : null);
  if (src) {
    return (
      <img
        src={src}
        alt={card.caption || t('moodboard.cardAlt')}
        draggable={false}
        className="w-full h-28 object-cover rounded-md pointer-events-none"
      />
    );
  }
  return (
    <div
      className={`w-full h-28 rounded-md flex flex-col items-center justify-center gap-1 text-[10px] ${
        'bg-surface-muted text-ink-muted'
      }`}
    >
      <ImageOff className="w-5 h-5" />
      <span>{card.assetId ? t('moodboard.assetMissing') : card.sourceUrl ? t('moodboard.previewUnavailable') : t('moodboard.noImage')}</span>
    </div>
  );
};

interface CardViewProps {
  card: MoodBoardCard;
  sections: MoodBoard['sections'];
  isLight: boolean;
  onUpdate: (id: string, updates: Partial<MoodBoardCard>) => void;
  onDelete: (card: MoodBoardCard) => void;
  onMove: (cardId: string, sectionId: string) => void;
}

const CardView: React.FC<CardViewProps> = ({ card, sections, isLight, onUpdate, onDelete, onMove }) => {
  const { t } = useLanguage();
  const [showNotes, setShowNotes] = useState(false);
  const [linkKind, setLinkKind] = useState<LinkKind | ''>(card.linkedEntity?.kind ?? '');
  const [linkId, setLinkId] = useState(card.linkedEntity?.id ?? '');

  const inputCls = `min-h-[36px] w-full rounded-md border px-2 py-1.5 text-xs outline-none transition-colors ${
    isLight
      ? 'border-slate-200 bg-white text-slate-800 focus:border-sky-400'
      : 'border-slate-700 bg-slate-950/60 text-slate-200 focus:border-sky-500'
  }`;

  const commitLink = (kind: LinkKind | '', id: string) => {
    setLinkKind(kind);
    setLinkId(id);
    onUpdate(card.id, {
      linkedEntity: kind && id.trim() ? { kind, id: id.trim() } : undefined,
    });
  };

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-moodboard-card', card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={`rounded-lg border p-2 space-y-2 ${
        'border-slate-200 dark:border-slate-700/70 bg-surface-sunken'
      }`}
    >
      <CardThumb card={card} isLight={isLight} />

      <input
        value={card.caption ?? ''}
        placeholder={t('moodboard.captionPlaceholder')}
        onChange={(e) => onUpdate(card.id, { caption: e.target.value })}
        className={inputCls}
      />

      <input
        value={card.tags.join(', ')}
        placeholder={t('moodboard.tagsPlaceholder')}
        onChange={(e) =>
          onUpdate(card.id, {
            tags: e.target.value
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          })
        }
        className={inputCls}
      />

      <div className="flex items-center gap-1.5">
        <select
          value={card.sectionId}
          onChange={(e) => onMove(card.id, e.target.value)}
          aria-label={t('moodboard.moveToSection')} title={t('moodboard.moveToSection')}
          className={`min-h-[36px] flex-1 rounded-md border px-1.5 py-1 text-xs outline-none ${
            isLight
              ? 'border-slate-200 bg-white text-slate-700'
              : 'border-slate-700 bg-slate-950/60 text-slate-300'
          }`}
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <button
          onClick={() => onDelete(card)}
          title={t('moodboard.deleteCard')}
          aria-label={t('moodboard.deleteCard')}
          className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md transition-colors ${
            'text-ink-muted hover:bg-danger-soft hover:text-danger'
          }`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <button
        onClick={() => setShowNotes((v) => !v)}
        aria-expanded={showNotes}
        className={`min-h-[36px] w-full flex items-center gap-1 px-1 text-[11px] font-semibold transition-colors rounded-md ${
          'text-ink-muted hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800'
        }`}
      >
        {showNotes ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        {t('moodboard.notesAndLink')}
      </button>

      {showNotes && (
        <div className="space-y-1.5">
          <input
            value={card.colorNotes ?? ''}
            placeholder={t('moodboard.colorNotesPlaceholder')}
            onChange={(e) => onUpdate(card.id, { colorNotes: e.target.value })}
            className={inputCls}
          />
          <input
            value={card.lensNotes ?? ''}
            placeholder={t('moodboard.lensNotesPlaceholder')}
            onChange={(e) => onUpdate(card.id, { lensNotes: e.target.value })}
            className={inputCls}
          />
          <input
            value={card.lightingNotes ?? ''}
            placeholder={t('moodboard.lightingNotesPlaceholder')}
            onChange={(e) => onUpdate(card.id, { lightingNotes: e.target.value })}
            className={inputCls}
          />
          <textarea
            value={card.notes ?? ''}
            placeholder={t('moodboard.notesPlaceholder')}
            rows={2}
            onChange={(e) => onUpdate(card.id, { notes: e.target.value })}
            className={`${inputCls} resize-y`}
          />
          <div className={`flex items-center gap-1 pt-1 text-ink-muted`}>
            <Link2 className="w-3.5 h-3.5 flex-shrink-0" />
            <select
              value={linkKind}
              onChange={(e) => commitLink(e.target.value as LinkKind | '', linkId)}
              aria-label={t('moodboard.linkedEntityKind')} title={t('moodboard.linkedEntityKind')}
              className={`min-h-[36px] rounded-md border px-1 py-1 text-xs outline-none flex-shrink-0 ${
                isLight
                  ? 'border-slate-200 bg-white text-slate-700'
                  : 'border-slate-700 bg-slate-950/60 text-slate-300'
              }`}
            >
              <option value="">—</option>
              {LINK_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(LINK_KIND_LABEL_KEYS[k])}
                </option>
              ))}
            </select>
            <input
              value={linkId}
              placeholder={t('moodboard.entityIdPlaceholder')}
              onChange={(e) => commitLink(linkKind, e.target.value)}
              className={`${inputCls} min-w-0 flex-1`}
            />
            {(linkKind || linkId) && (
              <button
                onClick={() => commitLink('', '')}
                title={t('moodboard.clearLink')}
                aria-label={t('moodboard.clearLink')}
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md transition-colors ${
                  'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {card.sourceUrl && (
            <p className={`truncate text-[10px] text-ink-subtle`} title={card.sourceUrl}>
              {t('moodboard.source', { url: card.sourceUrl })}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const MoodBoardPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { theme, openExportModal } = useWorkspaceUI();
  const isLight = theme === 'light';

  const boards = useMemo(() => project.moodBoards ?? [], [project.moodBoards]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const activeBoard = boards.find((b) => b.id === activeBoardId) ?? boards[0] ?? null;
  /** Session-only view mode (rule 38): sections board vs full collage. */
  const [view, setView] = useState<'sections' | 'collage'>('sections');
  const [extracting, setExtracting] = useState(false);
  const [paletteError, setPaletteError] = useState<string | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  /** Session-only selection inside the free-form collage (rule 38). */
  const [selectedCollageCardId, setSelectedCollageCardId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileTargetSectionRef = useRef<string | null>(null);
  const [pasteTargetSectionId, setPasteTargetSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [urlInput, setUrlInput] = useState('');

  // Collage needs every image source resolved (IDB blobs → object URLs).
  const allCards = useMemo(
    () => (activeBoard ? [...activeBoard.cards].sort((a, b) => a.order - b.order) : []),
    [activeBoard]
  );
  const imageSrcs = useMoodboardImageSrcs(allCards);

  const setBoards = useCallback(
    (next: MoodBoard[]) => runCommand(updateMoodBoardsCommand, { update: () => next, description: 'Edit mood boards' }, { domain: 'project' }),
    [runCommand],
  );

  const updateBoard = useCallback(
    (next: MoodBoard) => {
      // Merge against the LATEST boards, not the render-time array, so a write
      // that lands while another board is being edited does not revert it.
      runCommand(updateMoodBoardsCommand, {
        update: (boards) => boards.map((b) => (b.id === next.id ? next : b)),
        description: `Edit mood board ${next.title ?? ''}`.trim(),
      });
    },
    [runCommand],
  );

  /**
   * Mutate one board from its latest stored value. Required by anything that
   * writes after an `await` (asset upload, palette extraction): rebuilding from
   * the render-time board would drop cards added in the meantime.
   */
  const updateBoardWith = useCallback(
    (boardId: string, fn: (prev: MoodBoard) => MoodBoard) => {
      runCommand(updateMoodBoardsCommand, {
        update: (boards) => boards.map((b) => (b.id === boardId ? fn(b) : b)),
      });
    },
    [runCommand],
  );

  useEffect(() => {
    if (!activeBoard) {
      setPasteTargetSectionId(null);
      return;
    }
    const ids = new Set(activeBoard.sections.map((s) => s.id));
    if (!pasteTargetSectionId || !ids.has(pasteTargetSectionId)) {
      setPasteTargetSectionId(activeBoard.sections[0]?.id ?? null);
    }
  }, [activeBoard, pasteTargetSectionId]);

  const handleNewBoard = () => {
    const board = createBoard(createId('board'), t('shell.moodboard.defaultBoard', { number: boards.length + 1 }));
    setBoards([...boards, board]);
    setActiveBoardId(board.id);
  };

  const handleRenameBoard = (title: string) => {
    if (!activeBoard) return;
    updateBoard({ ...activeBoard, title });
  };

  const handleDeleteBoard = () => {
    if (!activeBoard) return;
    const remaining = boards.filter((b) => b.id !== activeBoard.id);
    setBoards(remaining);
    setActiveBoardId(remaining[0]?.id ?? null);
  };

  /** Persist collage layout settings on the board (shared with print/export). */
  const updateCollage = (updates: Partial<NonNullable<MoodBoard['collage']>>) => {
    if (!activeBoard) return;
    updateBoard({ ...activeBoard, collage: { ...(activeBoard.collage ?? {}), ...updates } });
  };

  const handleCollageLayoutChange = (cardId: string, layout: MoodBoardCardLayout) => {
    if (!activeBoard) return;
    updateBoard(setCardLayout(activeBoard, cardId, layout));
  };

  const handleCollageRaise = (cardId: string) => {
    if (!activeBoard) return;
    const next = bringCardToFront(activeBoard, cardId);
    if (next !== activeBoard) updateBoard(next);
  };

  /** Sample all board images and store the merged dominant-color palette. */
  const handleExtractPalette = async () => {
    if (!activeBoard || extracting) return;
    setExtracting(true);
    setPaletteError(null);
    try {
      const sources = allCards.map((card) => imageSrcs[card.id] ?? null);
      const palette = await extractBoardPalette(sources, 8);
      if (palette.length === 0) {
        setPaletteError(
          sources.some(Boolean) ? t('moodboard.paletteNoColors') : t('moodboard.paletteLoading'),
        );
        return;
      }
      // Written after an await: patch the stored board so cards added while
      // sampling was running survive.
      updateBoardWith(activeBoard.id, (prevBoard) => ({ ...prevBoard, palette }));
    } catch (error) {
      setPaletteError(error instanceof Error ? error.message : t('moodboard.paletteFailed'));
    } finally {
      setExtracting(false);
    }
  };

  const copyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex.toUpperCase());
      setCopiedHex(hex);
      window.setTimeout(() => setCopiedHex((current) => (current === hex ? null : current)), 1200);
    } catch {
      // Clipboard blocked — the hex label is selectable anyway.
    }
  };

  const handleAddSection = () => {
    if (!activeBoard) return;
    updateBoard(addSection(activeBoard, newSectionTitle.trim() || t('shell.moodboard.defaultSection', { number: activeBoard.sections.length + 1 })));
    setNewSectionTitle('');
  };

  const addImageFiles = useCallback(
    async (files: File[], sectionId: string) => {
      if (!activeBoard) return;
      const boardId = activeBoard.id;
      // Store every file first, then commit all the cards in ONE update built
      // from the latest board. Committing inside the loop would race a second
      // upload (or any other board edit) running at the same time.
      const stored: Array<{ assetId: string; caption: string }> = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const ref = await moodboardAssetStore.put(file, { source: file.name });
          stored.push({ assetId: ref.id, caption: file.name.replace(/\.[^.]+$/, '') });
        } catch {
          continue;
        }
      }
      if (stored.length === 0) return;
      updateBoardWith(boardId, (prevBoard) =>
        stored.reduce(
          (board, entry) =>
            addCard(board, {
              id: createId('card'),
              assetId: entry.assetId,
              caption: entry.caption,
              tags: [],
              sectionId,
            }),
          prevBoard,
        ),
      );
    },
    [activeBoard, updateBoardWith],
  );

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!activeBoard || !trimmed || !pasteTargetSectionId) return;
    try {
      updateBoard(
        addCard(activeBoard, {
          id: createId('card'),
          sourceUrl: trimmed,
          tags: [],
          sectionId: pasteTargetSectionId,
        }),
      );
      setUrlInput('');
    } catch {
      return;
    }
  };

  const handleUpdateCard = useCallback(
    (cardId: string, updates: Partial<MoodBoardCard>) => {
      if (!activeBoard) return;
      updateBoard({
        ...activeBoard,
        cards: activeBoard.cards.map((c) => (c.id === cardId ? { ...c, ...updates } : c)),
      });
    },
    [activeBoard, updateBoard],
  );

  const handleDeleteCard = useCallback(
    (card: MoodBoardCard) => {
      if (!activeBoard) return;
      const nextBoard = {
        ...activeBoard,
        cards: activeBoard.cards.filter((c) => c.id !== card.id),
      };
      const otherCards = [
        ...boards.filter((b) => b.id !== activeBoard.id).flatMap((b) => b.cards),
        ...nextBoard.cards,
      ];
      if (card.assetId && !otherCards.some((c) => c.assetId === card.assetId)) {
        void moodboardAssetStore.delete(card.assetId).catch(() => {});
      }
      updateBoard(nextBoard);
    },
    [activeBoard, boards, updateBoard],
  );

  const handleMoveCard = useCallback(
    (cardId: string, targetSectionId: string) => {
      if (!activeBoard) return;
      const targetCount = activeBoard.cards.filter((c) => c.sectionId === targetSectionId && c.id !== cardId).length;
      updateBoard(moveCard(activeBoard, cardId, targetSectionId, targetCount));
    },
    [activeBoard, updateBoard],
  );

  const handleContainerPaste = (e: React.ClipboardEvent) => {
    if (!activeBoard || !pasteTargetSectionId) return;
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    e.preventDefault();
    void addImageFiles(files, pasteTargetSectionId);
  };

  const handleSectionDrop = (e: React.DragEvent, sectionId: string) => {
    e.preventDefault();
    setDragOverSectionId(null);
    if (!activeBoard) return;
    const draggedCardId = e.dataTransfer.getData('application/x-moodboard-card');
    if (draggedCardId && activeBoard.cards.some((c) => c.id === draggedCardId)) {
      handleMoveCard(draggedCardId, sectionId);
      return;
    }
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) void addImageFiles(files, sectionId);
  };

  const openFilePicker = (sectionId: string) => {
    fileTargetSectionRef.current = sectionId;
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const sectionId = fileTargetSectionRef.current;
    e.target.value = '';
    if (sectionId && files.length > 0) void addImageFiles(files, sectionId);
  };

  const inputCls = `min-h-[36px] rounded-md border px-2 py-1.5 text-xs outline-none transition-colors ${
    isLight
      ? 'border-slate-200 bg-white text-slate-800 focus:border-sky-400'
      : 'border-slate-700 bg-slate-950/60 text-slate-200 focus:border-sky-500'
  }`;
  const btnCls = `min-h-[36px] flex items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
    isLight
      ? 'bg-slate-200/80 text-slate-700 hover:bg-slate-300/80'
      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
  }`;
  const mutedCls = 'text-ink-muted';

  return (
    // The panel is focusable so a paste anywhere in it lands on the board.
    // `role="group"` makes that a legitimate focus target rather than a
    // focusable plain container.
    <div
      role="group"
      aria-label={t('moodboard.ariaLabel')}
      tabIndex={0}
      onPaste={handleContainerPaste}
      className={`h-full overflow-y-auto p-3 space-y-3 outline-none bg-surface`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={handleFileInputChange}
      />

      <div className="flex items-center gap-1.5 flex-wrap">
        <Images className={`w-4 h-4 flex-shrink-0 ${mutedCls}`} />
        <select
          value={activeBoard?.id ?? ''}
          onChange={(e) => setActiveBoardId(e.target.value || null)}
          aria-label={t('moodboard.selectBoard')} title={t('moodboard.selectBoard')}
          className={`min-h-[36px] rounded-md border px-2 py-1.5 text-xs font-semibold outline-none ${
            isLight
              ? 'border-slate-200 bg-white text-slate-800'
              : 'border-slate-700 bg-slate-950/60 text-slate-200'
          }`}
        >
          {boards.length === 0 && <option value="">{t('moodboard.noBoardsYet')}</option>}
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
        <button onClick={handleNewBoard} className={btnCls} title={t('moodboard.createBoardTitle')}>
          <Plus className="w-3.5 h-3.5" /> {t('moodboard.newBoard')}
        </button>
        {activeBoard && (
          <>
            <input
              value={activeBoard.title}
              onChange={(e) => handleRenameBoard(e.target.value)}
              aria-label={t('moodboard.boardName')} title={t('moodboard.boardName')}
              className={`${inputCls} w-40`}
            />
            <div className={`flex p-0.5 rounded-md border border-line-strong bg-field`}>
              <button
                onClick={() => setView('sections')}
                aria-pressed={view === 'sections'}
                title={t('moodboard.sectionsViewTitle')}
                className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                  view === 'sections' ? ('bg-accent text-white') : mutedCls
                }`}
              >
                <Rows3 className="w-3 h-3" /> {t('moodboard.sections')}
              </button>
              <button
                onClick={() => setView('collage')}
                aria-pressed={view === 'collage'}
                title={t('moodboard.collageViewTitle')}
                className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                  view === 'collage' ? 'bg-accent text-white' : mutedCls
                }`}
              >
                <LayoutGrid className="w-3 h-3" /> {t('moodboard.collage')}
              </button>
            </div>
            <PdfExportButton onClick={() => openExportModal('moodboard')} title={t('moodboard.pdfTitle')} />
            <button
              onClick={handleDeleteBoard}
              title={t('moodboard.deleteBoard')}
              aria-label={t('moodboard.deleteBoard')}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md transition-colors ${
                'text-ink-muted hover:bg-danger-soft hover:text-danger'
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {!activeBoard ? (
        <p className={`py-8 text-center text-xs ${mutedCls}`}>
          {t('moodboard.emptyHint')}
        </p>
      ) : view === 'collage' ? (
        <>
          {/* Collage controls — persisted on the board so print/export match */}
          <div className="flex items-end gap-2 flex-wrap">
            <div className="flex flex-col gap-1">
              <span className={`text-[10px] font-bold uppercase ${mutedCls}`}>{t('moodboard.layout')}</span>
              <div className={`flex p-0.5 rounded-md border border-line-strong bg-field`}>
                {(['grid', 'free'] as const).map((mode) => {
                  const active = (activeBoard.collage?.mode ?? 'grid') === mode;
                  return (
                    <button
                      key={mode}
                      onClick={() => updateCollage({ mode })}
                      title={mode === 'grid' ? t('moodboard.gridTitle') : t('moodboard.freeTitle')}
                      className={`px-2 py-1 rounded text-[10px] font-bold transition-colors ${active ? 'bg-accent text-white' : mutedCls}`}
                    >
                      {mode === 'grid' ? t('moodboard.grid') : t('moodboard.free')}
                    </button>
                  );
                })}
              </div>
            </div>
            {(activeBoard.collage?.mode ?? 'grid') === 'grid' ? (
              <>
                <label className="flex flex-col gap-1">
                  <span className={`text-[10px] font-bold uppercase ${mutedCls}`}>{t('moodboard.columns')}</span>
                  <input
                    type="range" min={1} max={6} step={1}
                    value={activeBoard.collage?.columns ?? 3}
                    onChange={(e) => updateCollage({ columns: Number(e.target.value) })}
                    className="w-24 accent-sky-600"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={`text-[10px] font-bold uppercase ${mutedCls}`}>{t('moodboard.gap')}</span>
                  <input
                    type="range" min={0} max={24} step={1}
                    value={activeBoard.collage?.gap ?? 8}
                    onChange={(e) => updateCollage({ gap: Number(e.target.value) })}
                    className="w-20 accent-sky-600"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="flex flex-col gap-1">
                  <span className={`text-[10px] font-bold uppercase ${mutedCls}`}>{t('moodboard.canvasHeight')}</span>
                  <input
                    type="range" min={300} max={2000} step={50}
                    value={collageCanvasHeight(activeBoard)}
                    onChange={(e) => updateCollage({ canvasHeight: Number(e.target.value) })}
                    className="w-24 accent-sky-600"
                  />
                </label>
                <button
                  onClick={() => updateBoard(autoArrangeCollage(activeBoard))}
                  className={btnCls}
                  title={t('moodboard.autoArrangeTitle')}
                >
                  {t('moodboard.autoArrange')}
                </button>
              </>
            )}
            <label className="flex flex-col gap-1">
              <span className={`text-[10px] font-bold uppercase ${mutedCls}`}>{t('moodboard.background')}</span>
              <input
                type="color"
                value={activeBoard.collage?.background || '#ffffff'}
                onChange={(e) => updateCollage({ background: e.target.value })}
                className="w-10 h-8 p-0 border-0 bg-transparent cursor-pointer rounded"
                aria-label={t('moodboard.backgroundColor')}
              />
            </label>
            <button
              onClick={() => updateCollage({ showCaptions: !(activeBoard.collage?.showCaptions ?? true) })}
              className={`${btnCls} ${!(activeBoard.collage?.showCaptions ?? true) ? 'opacity-50' : ''}`}
              title={t('moodboard.captionsToggleTitle')}
            >
              {activeBoard.collage?.showCaptions ?? true ? t('moodboard.captionsOn') : t('moodboard.captionsOff')}
            </button>
            <button onClick={handleExtractPalette} disabled={extracting || allCards.length === 0} className={`${btnCls} disabled:opacity-40`}>
              <Palette className="w-3.5 h-3.5" /> {extracting ? t('moodboard.analyzing') : t('moodboard.extractPalette')}
            </button>
            <span className={`text-[10px] max-w-[220px] leading-snug ${mutedCls}`}>
              {t('moodboard.layoutSavedHint')}
            </span>
          </div>
          {paletteError && (
            <p className="text-[10px] text-rose-400" role="alert">{paletteError}</p>
          )}

          {(activeBoard.palette?.length ?? 0) > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-bold uppercase ${mutedCls}`}>{t('moodboard.dominantColors')}</span>
              {activeBoard.palette!.map((hex) => (
                <button
                  key={hex}
                  onClick={() => copyHex(hex)}
                  title={copiedHex === hex ? t('moodboard.copiedTitle', { hex: hex.toUpperCase() }) : t('moodboard.clickToCopyTitle', { hex: hex.toUpperCase() })}
                  className="group relative w-12 h-8 rounded border border-slate-400/60 cursor-pointer"
                  style={{ backgroundColor: hex }}
                >
                  {copiedHex === hex && (
                    <Copy className="absolute inset-0 m-auto w-3 h-3 text-white drop-shadow" />
                  )}
                </button>
              ))}
            </div>
          )}

          <div className={`rounded-xl overflow-auto bg-white dark:bg-slate-950/40`} style={{ maxHeight: 'calc(100% - 4rem)' }}>
            {(activeBoard.collage?.mode ?? 'grid') === 'free' ? (
              <CollageFreeform
                board={activeBoard}
                srcs={imageSrcs}
                onLayoutChange={handleCollageLayoutChange}
                onRaise={handleCollageRaise}
                selectedCardId={selectedCollageCardId}
                onSelect={setSelectedCollageCardId}
              />
            ) : (
              <CollageGrid
                cards={allCards}
                srcs={imageSrcs}
                collage={activeBoard.collage ?? {}}
              />
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddUrl();
              }}
              placeholder={t('moodboard.urlPlaceholder')}
              className={`${inputCls} flex-1 min-w-[200px]`}
            />
            <button onClick={handleAddUrl} disabled={!urlInput.trim()} className={`${btnCls} disabled:opacity-40`}>
              <Plus className="w-3.5 h-3.5" /> {t('moodboard.addUrlCard')}
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddSection();
              }}
              placeholder={t('moodboard.newSectionPlaceholder')}
              className={`${inputCls} w-44`}
            />
            <button onClick={handleAddSection} className={btnCls}>
              <Plus className="w-3.5 h-3.5" /> {t('moodboard.addSection')}
            </button>
            <span className={`text-[10px] ${mutedCls}`}>
              {t('moodboard.pasteHint')}
            </span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 items-start">
            {[...activeBoard.sections]
              .sort((a, b) => a.order - b.order)
              .map((section) => {
                const cards = activeBoard.cards
                  .filter((c) => c.sectionId === section.id)
                  .sort((a, b) => a.order - b.order);
                const isPasteTarget = pasteTargetSectionId === section.id;
                return (
                  <div
                    key={section.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverSectionId(section.id);
                    }}
                    onDragLeave={() => setDragOverSectionId((prev) => (prev === section.id ? null : prev))}
                    onDrop={(e) => handleSectionDrop(e, section.id)}
                    onClick={() => setPasteTargetSectionId(section.id)}
                    className={`mood-section rounded-xl border p-3 space-y-3 transition-colors ${
                      dragOverSectionId === section.id
                        ? 'border-sky-400 ring-2 ring-sky-400/30'
                        : isPasteTarget
                        ? isLight
                          ? 'border-sky-300 bg-slate-50'
                          : 'border-sky-700/60 bg-slate-950/40'
                        : isLight
                        ? 'border-slate-200 bg-slate-50/50'
                        : 'border-slate-800 bg-slate-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-semibold truncate" title={section.title}>
                        {section.title}
                      </span>
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                        'bg-surface-muted text-ink-muted'
                      }`}>
                        {cards.length}
                      </span>
                    </div>

                    <button onClick={() => openFilePicker(section.id)} className={`${btnCls} w-full`}>
                      <Plus className="w-3.5 h-3.5" /> {t('moodboard.addImages')}
                    </button>
                    <div className="mood-cards">
                    {cards.map((card) => (
                      <CardView
                        key={card.id}
                        card={card}
                        sections={activeBoard.sections}
                        isLight={isLight}
                        onUpdate={handleUpdateCard}
                        onDelete={handleDeleteCard}
                        onMove={handleMoveCard}
                      />
                    ))}

                    </div>
                  </div>
                );
              })}
          </div>
        </>
      )}
    </div>
  );
};
