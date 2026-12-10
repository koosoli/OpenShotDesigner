const prefix = 'cam-letter-';

export const cameraPackageLetter = (cameraLabel?: string) => (cameraLabel || 'A').toUpperCase().trim();

export const cameraPackageLink = (letter: string) => `${prefix}${letter}`;

/** Camera packages and their rig rows follow the letter shared by a scene's placements. */
export function linkedCameraEquipmentLetter(link: string): string | undefined {
  const letter = /^(?:cam-letter-|rig-[a-z]+-)(.*)$/.exec(link)?.[1];
  return letter !== undefined && letter === letter.trim().toUpperCase() ? letter : undefined;
}
