/**
 * The story board: acts, beats and cause-and-effect links, before and beside
 * the screenplay. Canvas coordinates are board units (CSS pixels at 100%).
 */
export interface StoryAct {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The board it is on; absent means the main canvas. */
  canvasId?: string;
  /** Drawn as a compact box, with its beats hidden. */
  collapsed?: boolean;
}

export interface StoryBeat {
  id: string;
  title: string;
  notes?: string;
  x: number;
  y: number;
  /** The author says this thread is meant to end here, so it is not "open". */
  endsThread?: boolean;
  /** Script scene ids (scene heading line ids) where this beat is written. */
  sceneIds?: string[];
  characterIds?: string[];
  /** The board it is on; absent means the main canvas. */
  canvasId?: string;
  /** The collapsed act hiding this beat. Otherwise act membership is by position. */
  collapsedInto?: string;
}

/** `from` causes or sets up `to`. */
export interface StoryLink {
  id: string;
  from: string;
  to: string;
}

/** An extra board beside the main one. */
export interface StoryCanvas {
  id: string;
  title: string;
}

export interface StoryBoard {
  /** Shared by every canvas. */
  logline?: string;
  /** Name of the main canvas, if renamed. */
  mainTitle?: string;
  canvases?: StoryCanvas[];
  acts: StoryAct[];
  beats: StoryBeat[];
  links: StoryLink[];
}
