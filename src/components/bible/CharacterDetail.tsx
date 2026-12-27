import React, { useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, Pencil, Star, UserPlus, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { characterNameError, renameCharacterCommand, saveProfileCommand, type CharacterSceneAppearance, type SaveProfileInput } from '../../domain/client/bibleCharacters';
import type { CharacterProfile } from '../../domain/client/types';
import { assignCastCommand, castNewActorCommand, setCastNumberCommand } from '../../domain/commands/people';
import { createId } from '../../domain/ids';
import { collectCharacterDialogue } from '../../domain/script/logic';
import type { Character } from '../../domain/script/types';
import { actOfBeat } from '../../domain/story/logic';
import { storeImageAsset } from '../../utils/assetImages';
import { ProjectImage } from '../common/ProjectImage';
import { useDialogs } from '../dialog/DialogProvider';
import { ActorCard } from './ActorCard';
import { button, control, Field, heading, primaryButton } from './fields';
import { useBibleWrites } from './useBibleWrites';
import { useLanguage } from '../../i18n/LanguageContext';
import { characterNameErrorDisplay } from './displayLabels';

interface Props {
  character: Character;
  catalog: Character[];
  appearances: CharacterSceneAppearance[];
  speeches: number;
  words: number;
  onBack: () => void;
}

const imageFiles = (files: FileList) => Array.from(files).filter((file) => file.type.startsWith('image/'));

export const CharacterDetail: React.FC<Props> = ({ character, catalog, appearances, speeches, words, onBack }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { setActiveRightTab } = useWorkspaceUI();
  const { prompt, notice } = useDialogs();
  const { run: write } = useBibleWrites();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [newActor, setNewActor] = useState<{ name: string; age: string } | null>(null);

  const name = character.canonicalName;
  const profile = project.characterProfiles?.find((item) => item.characterId === character.id);
  const images = profile?.imageIds ?? [];
  const assignment = project.castAssignments?.find((item) => item.characterId === character.id);
  const people = [...(project.people ?? [])].sort((a, b) =>
    Number(b.kind === 'cast') - Number(a.kind === 'cast') || a.displayName.localeCompare(b.displayName));
  const actor = project.people?.find((person) => person.id === assignment?.personId);
  const lineCount = collectCharacterDialogue(project.scriptLines ?? [], name, character.aliases).length;
  const board = project.storyBoard;
  const beats = board?.beats.filter((beat) => beat.characterIds?.includes(character.id)) ?? [];

  const save = (patch: SaveProfileInput['patch'], what: string) =>
    write(saveProfileCommand, { catalog, characterId: character.id, patch, description: `Edit ${name} ${what}` });
  const edit = (patch: Partial<Omit<CharacterProfile, 'characterId'>>, what: string) => save(() => patch, what);

  const addImages = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    try {
      const stored: string[] = [];
      for (const file of files) stored.push((await storeImageAsset(file, { source: 'character reference' })).assetId);
      save((current) => ({ imageIds: [...new Set([...(current?.imageIds ?? []), ...stored])] }), 'references');
    } catch (error) {
      await notice({ title: t('bible.imageNotAdded'), message: error instanceof Error ? error.message : t('bible.imageUnreadable') });
    } finally {
      setBusy(false);
    }
  };

  const rename = async () => {
    const next = await prompt({
      title: t('bible.renameCharacter', { name }),
      message: t('bible.renameMessage'),
      label: t('bible.characterName'),
      defaultValue: name,
      confirmLabel: t('common.rename'),
    });
    if (next === null || next.trim().toUpperCase() === name) return;
    const error = characterNameError(catalog, next, character.id);
    if (error) {
      await notice({ title: t('bible.notRenamed'), message: characterNameErrorDisplay(t, error) });
      return;
    }
    runCommand(renameCharacterCommand, { catalog, characterId: character.id, name: next }, { domain: 'project' });
  };

  const castNewActor = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newActor?.name.trim()) return;
    runCommand(castNewActorCommand, { characterId: character.id, personId: createId('person'), ...newActor, characters: catalog }, { domain: 'people' });
    setNewActor(null);
  };

  return (
    <article
      className="space-y-5 p-4"
      aria-label={name}
      onPaste={(event) => {
        const files = imageFiles(event.clipboardData.files);
        if (files.length === 0) return;
        event.preventDefault();
        void addImages(files);
      }}
    >
      <header className="flex flex-wrap items-center gap-3">
        <button type="button" className={`${button} @2xl:hidden`} onClick={onBack}><ArrowLeft className="size-3.5" /> {t('bible.allCharacters')}</button>
        <h3 className="min-w-0 flex-1 text-xl font-semibold tracking-tight text-ink wrap-anywhere">{name}</h3>
        <button type="button" className={button} onClick={() => void rename()}><Pencil className="size-3.5" /> {t('common.rename')}</button>
      </header>

      <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_6rem_5rem]">
        <label className="block min-w-0">
          <span className={heading}>{t('bible.actor')}</span>
          <select
            value={assignment?.personId ?? ''}
            onChange={(event) => runCommand(assignCastCommand, { characterId: character.id, personId: event.target.value, characters: catalog }, { domain: 'people' })}
            className={`${control} mt-1`}
          >
            <option value="">{t('bible.notCast')}</option>
            {people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}
          </select>
        </label>
        <Field label={t('bible.characterAge')} value={profile?.age} onCommit={(age) => edit({ age }, 'age')} />
        {assignment && (
          <Field
            label={t('bible.castNumber')}
            value={String(assignment.castNumber ?? '')}
            onCommit={(value) => {
              const castNumber = Number(value);
              if (Number.isInteger(castNumber) && castNumber > 0) runCommand(setCastNumberCommand, { characterId: character.id, castNumber }, { domain: 'people' });
            }}
          />
        )}
      </div>

      {actor ? (
        <ActorCard key={actor.id} person={actor} />
      ) : newActor ? (
        <form aria-label={t('bible.newActor')} onSubmit={castNewActor} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface-sunken p-3">
          <label className="min-w-0 flex-1">
            <span className={heading}>{t('bible.actorName')}</span>
            <input autoFocus required value={newActor.name} onChange={(event) => setNewActor({ ...newActor, name: event.target.value })} className={`${control} mt-1`} />
          </label>
          <label className="w-24">
            <span className={heading}>{t('contacts.actorAge')}</span>
            <input value={newActor.age} onChange={(event) => setNewActor({ ...newActor, age: event.target.value })} className={`${control} mt-1`} />
          </label>
          <button type="submit" className={primaryButton}>{t('bible.addAndCast')}</button>
          <button type="button" className={button} onClick={() => setNewActor(null)}>{t('common.cancel')}</button>
        </form>
      ) : (
        <button type="button" className={button} onClick={() => setNewActor({ name: '', age: '' })}><UserPlus className="size-3.5" /> {t('bible.newActor')}</button>
      )}

      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-3">
          <Field label={t('bible.description')} rows={3} value={profile?.description} placeholder={t('bible.descriptionPlaceholder')} onCommit={(description) => edit({ description }, 'description')} />
          <Field label={t('bible.backstory')} rows={4} value={profile?.backstory} placeholder={t('bible.backstoryPlaceholder')} onCommit={(backstory) => edit({ backstory }, 'backstory')} />
          <Field label={t('bible.characterArc')} rows={3} value={profile?.arc} placeholder={t('bible.arcPlaceholder')} onCommit={(arc) => edit({ arc }, 'arc')} />
        </div>

        <div className="min-w-0 space-y-5">
          <section aria-label={t('bible.referenceImages')}>
            <h4 className={heading}>{t('bible.referenceImages')}</h4>
            <div
              role="group"
              aria-label={t('bible.dropOrPasteImages')}
              tabIndex={0}
              onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setDragOver(true); } }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => { event.preventDefault(); setDragOver(false); void addImages(imageFiles(event.dataTransfer.files)); }}
              className={`mt-1 grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2 rounded-xl border border-dashed p-2 ${dragOver ? 'border-accent bg-accent-soft' : 'border-line-strong'}`}
            >
              {images.map((imageId, index) => (
                <figure key={imageId} className="relative aspect-square overflow-hidden rounded-lg bg-surface-sunken">
                  <ProjectImage imageRef={imageId} alt={t('bible.referenceAlt', { name, index: index + 1 })} className="size-full object-cover" />
                  <button type="button" aria-label={t('bible.removeReference', { index: index + 1 })} onClick={() => edit({ imageIds: images.filter((id) => id !== imageId) }, 'references')} className="absolute right-1 top-1 rounded-md border border-line bg-surface p-1 text-ink"><X className="size-3" /></button>
                  {index > 0 && (
                    <button type="button" aria-label={t('bible.useReferenceAsPortrait', { index: index + 1 })} title={t('bible.useAsPortrait')} onClick={() => edit({ imageIds: [imageId, ...images.filter((id) => id !== imageId)] }, 'portrait')} className="absolute bottom-1 right-1 rounded-md border border-line bg-surface p-1 text-ink"><Star className="size-3" /></button>
                  )}
                </figure>
              ))}
              <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg text-xs text-ink-muted hover:bg-surface-hover">
                <ImagePlus className="size-5" /> {busy ? t('bible.adding') : t('bible.addImage')}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(event) => { if (event.target.files) void addImages(imageFiles(event.target.files)); event.target.value = ''; }}
              />
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">{t('bible.imagesHint')}</p>
          </section>

          <section aria-label={t('bible.inScript')}>
            <h4 className={heading}>{t('bible.inScript')}</h4>
            <p className="mt-1 text-sm text-ink">
              {t('bible.scriptStats', { speeches, speechWord: t(speeches === 1 ? 'bible.speech' : 'bible.speeches'), lines: lineCount, lineWord: t(lineCount === 1 ? 'bible.line' : 'bible.lines'), words, wordWord: t(words === 1 ? 'bible.word' : 'bible.words') })}
            </p>
            <ul className="mt-1 divide-y divide-line">
              {appearances.map((scene) => (
                <li key={scene.sceneId} className="flex items-baseline gap-2 py-1.5 text-xs">
                  <span className="w-7 shrink-0 text-right tabular-nums text-ink-muted">{scene.sceneNumber}</span>
                  <span className="min-w-0 flex-1 font-mono text-ink wrap-anywhere">{scene.heading}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] ${scene.speaks ? 'border-accent text-accent-ink' : 'border-line-strong text-ink-muted'}`}>{scene.speaks ? t('bible.speaks') : t('bible.appears')}</span>
                </li>
              ))}
            </ul>
            {appearances.length === 0 && <p className="text-xs text-ink-muted">{t('bible.notInAnyScene')}</p>}
          </section>

          <section aria-label={t('bible.onStoryBoard')}>
            <h4 className={heading}>{t('bible.onStoryBoard')}</h4>
            <ul className="mt-1 space-y-1">
              {beats.map((beat) => (
                <li key={beat.id}>
                  <button type="button" onClick={() => setActiveRightTab('story')} className="w-full rounded-lg border border-line px-2.5 py-1.5 text-left text-xs text-ink hover:bg-surface-hover">
                    <span className="font-semibold">{beat.title || t('story.untitledBeat')}</span>
                    <span className="ml-2 text-ink-muted">{board && actOfBeat(board, beat)?.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            {beats.length === 0 && <p className="mt-1 text-xs text-ink-muted">{t('bible.noBeatIncludes', { name })}</p>}
          </section>
        </div>
      </div>
    </article>
  );
};
