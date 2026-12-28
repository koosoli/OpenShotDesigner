/**
 * The actor element inspector.
 *
 * Lifted out of `InspectorPanel`, which held twelve of these in one switch and
 * had reached 4,600 lines because every new field was one more branch in a file
 * nobody could read end to end (AGENTS.md: one file per variant).
 *
 * Follows `LightInspector`: it reads what it needs from context directly rather
 * than taking a long prop list, since a twenty-prop list is only a copy of the
 * context with extra steps.
 */

import { cachedScriptBreakdown } from '../../../domain/script/breakdownCache';
import React, { useId } from 'react';
import { inspectorSelectClass } from '../shared/InspectorPrimitives';
import type { ActorElement } from '../../../types';
import { ACTOR_COLOR_PALETTE } from '../../../constants/presets';
import { Compass, MessageCircle, User } from 'lucide-react';
import { RubricSection, WaypointListEditor } from '../shared/InspectorPrimitives';
import { collectCharacterDialogue } from '../../../domain/script/logic';
import { createId } from '../../../domain/ids';
import { useFloorPlan } from '../../../context/FloorPlanContext';
import { useLanguage } from '../../../i18n/LanguageContext';

/** Stable empty script, so the shared breakdown cache can hit. */
const NO_LINES: never[] = [];

interface ActorInspectorProps {
  actor: ActorElement;
  isLight: boolean;
}

export const ActorInspector: React.FC<ActorInspectorProps> = ({ actor, isLight }) => {
  const { t } = useLanguage();
  const fieldId = useId();
  const selectClass = inspectorSelectClass(isLight);
  const { activeSetup, project, updateElement, playback, updateSetupMeta, displaySettings, updateDisplaySettings } = useFloorPlan();
  // Script characters (persisted catalog merged with cues detected in the
  // attached screenplay) for linking actor markers; empty when no script.
  const scriptCharacters = React.useMemo(
    () => cachedScriptBreakdown(project.scriptLines ?? NO_LINES, project.characters, project.locations).characters,
    [project.scriptLines, project.characters, project.locations],
  );
      const updateActorSpeech = (beat: number, text: string) => {
        const cues = actor.speechCues || [];
        const existing = cues.find((cue) => cue.beat === beat);
        const next = text.length === 0
          ? cues.filter((cue) => cue.beat !== beat)
          : existing
            ? cues.map((cue) => cue.id === existing.id ? { ...cue, text } : cue)
            : [...cues, { id: createId('speech'), beat, text }];
        updateElement(actor.id, { speechCues: next });
      };
      const linkedCharacter = scriptCharacters.find((c) => c.id === actor.characterId);
      const nameMatchedCharacter = !linkedCharacter && (actor.characterName || '').trim()
        ? scriptCharacters.find((c) =>
            c.canonicalName === actor.characterName?.trim().toUpperCase() ||
            c.aliases.some((alias) => alias.toUpperCase() === actor.characterName?.trim().toUpperCase()))
        : undefined;
      const effectiveCharacter = linkedCharacter ?? nameMatchedCharacter;
      const scriptedLines = effectiveCharacter
        ? collectCharacterDialogue(
            project.scriptLines || [],
            effectiveCharacter.canonicalName,
            effectiveCharacter.aliases,
          )
        : [];
      return (
        <div className="space-y-3 pt-1">
          {/* Rubric 1: Character & Stance */}
          <RubricSection
            persistKey="actorinspector.character-stance"
            title={t('inspector.characterStance')}
            icon={<User className="w-3.5 h-3.5 text-ok" />}
            badge={
              actor.characterName ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-ok font-bold truncate max-w-[100px]">
                  {actor.characterName}
                </span>
              ) : undefined
            }
            defaultOpen={true}
            isLight={isLight}
          >
            <div>
              <span className="opacity-60 block mb-1">{t('inspector.scriptCharacter')}</span>
              {scriptCharacters.length > 0 ? (
                <select
                  aria-label={t('inspector.scriptCharacter')}
                  value={actor.characterId || ''}
                  onChange={(event) => {
                    const picked = scriptCharacters.find((c) => c.id === event.target.value);
                    updateElement(actor.id, {
                      characterId: picked?.id,
                      ...(picked ? { characterName: picked.canonicalName } : {}),
                    });
                  }}
                  className={selectClass}
                >
                  <option value="">{t('inspector.notFromScriptFreeText')}</option>
                  {scriptCharacters.map((character) => (
                    <option key={character.id} value={character.id}>
                      {character.canonicalName}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-[10px] opacity-50 leading-snug">
                  {t('inspector.noScriptAttachedNameTheCharacterFreely')}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${fieldId}-character-name-id`} className="opacity-60 block mb-1">{t('inspector.characterNameID')}</label>
              <input id={`${fieldId}-character-name-id`}
                type="text"
                value={actor.characterName || ''}
                placeholder={t('inspector.eGSARAHLeadDetective')}
                onChange={(e) => updateElement(actor.id, { characterName: e.target.value })}
                className={`w-full border rounded-lg p-2 ${
                  'bg-field text-ink border-line-strong'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="opacity-60 block mb-1">{t('actor.role')}</span>
                <select aria-label={t('actor.role')} value={actor.role ?? 'actor'} onChange={(e) => updateElement(actor.id, { role: e.target.value as ActorElement['role'] })} className={selectClass}>
                  <option value="actor">{t('actor.role.actor')}</option>
                  <option value="extra">{t('actor.role.extra')}</option>
                </select>
              </div>
              <div>
                <span className="opacity-60 block mb-1">{t('actor.gender')}</span>
                <select aria-label={t('actor.gender')} value={actor.gender ?? ''} onChange={(e) => updateElement(actor.id, { gender: (e.target.value || undefined) as ActorElement['gender'] })} className={selectClass}>
                  <option value="">—</option>
                  <option value="male">{t('actor.gender.male')}</option>
                  <option value="female">{t('actor.gender.female')}</option>
                </select>
              </div>
              <div>
                <span className="opacity-60 block mb-1">{t('actor.ageGroup')}</span>
                <select aria-label={t('actor.ageGroup')} value={actor.ageGroup ?? 'adult'} onChange={(e) => updateElement(actor.id, { ageGroup: e.target.value as ActorElement['ageGroup'] })} className={selectClass}>
                  {(['child','teen','adult','middle-aged','elderly'] as const).map((a) => <option key={a} value={a}>{t(`actor.age.${a}` as never)}</option>)}
                </select>
              </div>
              <div>
                <span className="opacity-60 block mb-1">{t('actor.ethnicity')}</span>
                <select aria-label={t('actor.ethnicity')} value={actor.ethnicity ?? ''} onChange={(e) => updateElement(actor.id, { ethnicity: (e.target.value || undefined) as ActorElement['ethnicity'] })} className={selectClass}>
                  <option value="">—</option>
                  {(['black','white','east-asian','south-asian','latino','middle-eastern','other'] as const).map((a) => <option key={a} value={a}>{t(`actor.ethnicity.${a}` as never)}</option>)}
                </select>
              </div>
            </div>

            {/* Color Marker */}
            <div>
              <span id={`${fieldId}-avatar-color-group`} className="opacity-60 block mb-1">{t('inspector.avatarColor')}</span>
              <div role="group" aria-labelledby={`${fieldId}-avatar-color-group`} className="flex gap-2">
                {ACTOR_COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    onClick={() => updateElement(actor.id, { color: c })}
                    title={t('inspector.avatarColorColor', { color: c })}
                    aria-label={t('inspector.avatarColorColor', { color: c })}
                    aria-pressed={actor.color === c}
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-full border ${
                      actor.color === c ? 'border-white ring-2 ring-emerald-400' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Actor Stance */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => updateElement(actor.id, { isStanding: true })}
                className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  actor.isStanding
                    ? 'bg-emerald-700 text-white border-emerald-500 shadow-sm'
                    : 'bg-surface-sunken text-ink-muted border-line-strong'
                }`}
              >
                {t('inspector.standing')}
              </button>
              <button
                onClick={() => updateElement(actor.id, { isStanding: false })}
                className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  !actor.isStanding
                    ? 'bg-emerald-700 text-white border-emerald-500 shadow-sm'
                    : 'bg-surface-sunken text-ink-muted border-line-strong'
                }`}
              >
                {t('inspector.seatedChair')}
              </button>
            </div>

            {/* Blocking Action & Dialogue notes */}
            <div>
              <label htmlFor={`${fieldId}-actor-action-dialogue-notes`} className="opacity-60 block mb-1">{t('inspector.actorActionDialogueNotes')}</label>
              <textarea id={`${fieldId}-actor-action-dialogue-notes`}
                value={actor.actionNotes || ''}
                onChange={(e) => updateElement(actor.id, { actionNotes: e.target.value })}
                placeholder={t('inspector.eGEntersThroughFrontDoorOn')}
                rows={2}
                className={`w-full border rounded-lg p-2 focus:border-emerald-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              />
            </div>
          </RubricSection>

          <RubricSection
            persistKey="actorinspector.speech-by-beat"
            title={t('inspector.speechByBeat')}
            icon={<MessageCircle className="w-3.5 h-3.5 text-ok" />}
            badge={
              <button
                type="button"
                onClick={() => updateDisplaySettings({ showSpeechBubbles: !displaySettings.showSpeechBubbles })}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  displaySettings.showSpeechBubbles
                    ? 'bg-emerald-500/15 text-ok border-emerald-500/30'
                    : 'bg-surface-muted text-slate-500 border-line-strong'
                }`}
              >
                {displaySettings.showSpeechBubbles ? t('inspector.bubblesOn') : t('inspector.bubblesOff')}
              </button>
            }
            defaultOpen={true}
            isLight={isLight}
          >
            <p className="text-[10px] opacity-60 mb-2">
              {t('inspector.dialogueFollowsTheTimelineEvenWhenThe')}
              {effectiveCharacter && scriptedLines.length > 0
                ? t('inspector.scriptedLinesForNameCanBePicked', { name: effectiveCharacter.canonicalName })
                : ''}
            </p>
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {Array.from({ length: Math.max(1, playback.totalBeats) }, (_, index) => index + 1).map((beat) => {
                const cue = (actor.speechCues || []).find((item) => item.beat === beat);
                const active = Math.round(playback.currentBeat) === beat;
                return (
                  <div
                    key={beat}
                    className={`rounded-lg border ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-line bg-surface-sunken'
                    }`}
                  >
                    <div className="flex items-center gap-2 p-1.5">
                      <span className={`w-7 text-[10px] font-mono font-bold ${active ? 'text-ok' : 'opacity-50'}`}>B{beat}</span>
                      <input
                        type="text"
                        value={cue?.text || ''}
                        onChange={(event) => updateActorSpeech(beat, event.target.value)}
                        placeholder={beat === 1 ? t('inspector.whatDoesTheActorSay') : t('inspector.silentBeat')}
                        aria-label={t('inspector.nameSpeechAtBeatBeat', { name: actor.name, beat })}
                        className={`flex-1 min-w-0 border rounded-md px-2 py-1 text-[11px] ${
                          'bg-surface text-ink border-line-strong'
                        }`}
                      />
                    </div>
                    {scriptedLines.length > 0 && (
                      <select
                        value=""
                        onChange={(event) => {
                          const pickedLine = scriptedLines.find((line) => line.lineId === event.target.value);
                          if (pickedLine) updateActorSpeech(beat, pickedLine.text);
                        }}
                        aria-label={t('inspector.pickAScriptedLineForNameAt', { name: actor.name, beat })}
                        className={`w-full px-2 py-1 mb-1.5 mx-1 text-[10px] rounded-md border cursor-pointer ${
                          'bg-surface text-ink-muted border-line-strong'
                        }`}
                        style={{ width: 'calc(100% - 0.5rem)' }}
                      >
                        <option value="">{t('inspector.pickLineFromScript')}</option>
                        {scriptedLines.map((line, lineIndex) => (
                          <option key={line.lineId} value={line.lineId}>
                            {(line.sceneNumber ? `Sc${line.sceneNumber} ` : '') +
                              `#${lineIndex + 1} ` +
                              (line.text.length > 58 ? `${line.text.slice(0, 55)}...` : line.text)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </RubricSection>

          {/* Rubric 2: Waypoints & Movement */}
          {(() => {
            const nextBeat = Math.max(2, ...(actor.path || []).map((wp) => wp.beat + 1));
            const handleAddActorWp = () => {
              const existingPath = actor.path || [];
              const lastPoint = existingPath.length > 0
                ? existingPath[existingPath.length - 1]
                : { x: actor.x, y: actor.y, rotation: actor.rotation || 0 };
              const angleRad = ((lastPoint.rotation || 0) * Math.PI) / 180;
              const offsetDist = 50;
              const newWp = {
                id: createId('wp'),
                x: Math.round(lastPoint.x + Math.cos(angleRad) * offsetDist),
                y: Math.round(lastPoint.y + Math.sin(angleRad) * offsetDist),
                rotation: lastPoint.rotation || 0,
                beat: nextBeat,
                dialogueCue: '',
              };
              updateElement(actor.id, { path: [...existingPath, newWp] });
              if (nextBeat > (activeSetup.totalBeats || 1)) {
                updateSetupMeta({ totalBeats: nextBeat });
              }
            };

            return (
              <RubricSection
            persistKey="actorinspector.waypoints-trajectory"
                title={t('inspector.waypointsTrajectory')}
                icon={<Compass className="w-3.5 h-3.5 text-accent-ink" />}
                defaultOpen={true}
                isLight={isLight}
                headerRight={
                  <button
                    type="button"
                    title={t('inspector.addActorWaypointBeatBeat', { beat: nextBeat })}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      handleAddActorWp();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-700 hover:bg-emerald-700 active:scale-95 text-white transition-all cursor-pointer select-none"
                  >
                    {t('inspector.waypoint')}
                  </button>
                }
              >
                {/* Add Waypoint Button */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleAddActorWp();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  className={`w-full py-2 border rounded-lg text-xs font-semibold cursor-pointer select-none active:scale-[0.98] transition-transform ${
                    'bg-emerald-50 dark:bg-slate-800 text-ok border-emerald-300 dark:border-slate-700 hover:bg-emerald-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {t('inspector.addActorWaypointBeatBeat2', { beat: nextBeat })}
                </button>

            {/* Editable waypoint list */}
            <WaypointListEditor
              elementId={actor.id}
              path={actor.path || []}
              baseRotation={actor.rotation}
              accentClass="text-ok"
              isLight={isLight}
            />
          </RubricSection>
        );
      })()}
    </div>
  );
};
