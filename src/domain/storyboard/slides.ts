/** Board-wide derivations: presentation slides and the reusable image list. */
import type { CameraElement, Project, SceneSetup, Shot } from '../../types';
import { framesOf, visibleStoryboardSlots, type FrameSlot } from '../../utils/storyboardFrames';
import { orderedStoryboardShots } from '../../utils/storyboardOrder';

/** Used when a shot carries no usable duration. */
export const DEFAULT_SHOT_SECONDS = 3;

export interface StoryboardSlide {
  id: string;
  setupId: string;
  setupName: string;
  shot: Shot;
  slot: FrameSlot;
  camera?: CameraElement;
  /** Animatic time: the shot's duration shared between its frames. */
  seconds: number;
}

export const buildSlides = (setups: readonly SceneSetup[], omitBlankWaypoints = false): StoryboardSlide[] =>
  setups.flatMap((setup) =>
    orderedStoryboardShots(setup).flatMap((shot) => {
      const camera = setup.elements.find(
        (element): element is CameraElement => element.type === 'camera' && element.id === shot.cameraId,
      );
      const slots = visibleStoryboardSlots(shot, camera, omitBlankWaypoints);
      const total = shot.estDurationSeconds > 0 ? shot.estDurationSeconds : DEFAULT_SHOT_SECONDS;
      return slots.map((slot) => ({
        id: `${setup.id}:${shot.id}:${slot.key}`,
        setupId: setup.id,
        setupName: setup.name,
        shot,
        slot,
        camera,
        seconds: total / slots.length,
      }));
    }),
  );

export interface LibraryImage {
  ref: string;
  label: string;
  source: 'storyboard' | 'moodboard';
}

/** Every picture already used on a storyboard frame or mood-board card, once each. */
export const collectLibraryImages = (project: Pick<Project, 'setups' | 'moodBoards'>): LibraryImage[] => {
  const found = new Map<string, LibraryImage>();
  const add = (ref: string | undefined, label: string, source: LibraryImage['source']) => {
    if (ref && !found.has(ref)) found.set(ref, { ref, label, source });
  };
  for (const setup of project.setups) {
    for (const shot of setup.shots) {
      for (const frame of Object.values(framesOf(shot))) {
        add(frame.image, `${setup.name} · shot ${shot.shotNumber}`, 'storyboard');
      }
    }
  }
  for (const board of project.moodBoards ?? []) {
    for (const card of board.cards) {
      add(card.assetId, card.caption ? `${board.title} · ${card.caption}` : board.title, 'moodboard');
    }
  }
  return [...found.values()];
};
