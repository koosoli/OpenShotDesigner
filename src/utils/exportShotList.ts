import { CameraElement, Project, SceneSetup, ScriptLine, ScriptMark, Shot } from '../types';
import { shotScriptExcerpt } from '../domain/script/shotExcerpt';
import { effectiveMovement } from './cameraMovement';
import { downloadCsv, safeFileName } from './download';

/** Pass to add the Script column: the screenplay text each shot covers. */
export interface ShotListScriptSource { marks: readonly ScriptMark[]; lines: readonly ScriptLine[] }

const scriptCell = (shot: Shot, script: ShotListScriptSource): string =>
  `"${shotScriptExcerpt(shot, script.marks, script.lines).replace(/"/g, '""')}"`;

export function exportShotListToCsv(setup: SceneSetup, projectTitle: string, script?: ShotListScriptSource): void {
  const cameras = (setup.elements || []).filter((e) => e.type === 'camera') as CameraElement[];
  const camById = new Map(cameras.map((c) => [c.id, c]));
  const headers = [
    'Scene',
    'Shot #',
    'Shot Name / Subject',
    'Camera',
    'Shot Size',
    'Lens (mm)',
    'Camera Angle',
    'Movement',
    'Status',
    'Takes',
    'Est Duration (s)',
    'Framing & Action Notes',
    'Equipment Notes',
    ...(script ? ['Script'] : []),
  ];

  const rows = setup.shots.map((shot: Shot) => [
    `"${shot.sceneNumber || setup.sceneNumber || '1'}"`,
    `"${shot.shotNumber || ''}"`,
    `"${(shot.name || '').replace(/"/g, '""')}"`,
    `"${shot.cameraLabel || ''}"`,
    `"${shot.shotSize || ''}"`,
    `"${shot.lensMm ? `${shot.lensMm}mm` : ''}"`,
    `"${shot.cameraAngle || ''}"`,
    `"${effectiveMovement(shot, camById.get(shot.cameraId))}"`,
    `"${shot.status || 'planned'}"`,
    `"${shot.takesCount || 0}"`,
    `"${shot.estDurationSeconds || 0}"`,
    `"${(shot.framingDescription || '').replace(/"/g, '""')}"`,
    `"${(shot.equipmentNotes || '').replace(/"/g, '""')}"`,
    ...(script ? [scriptCell(shot, script)] : []),
  ]);

  const csvContent = [
    `# Open Shot Designer Shot List - ${projectTitle} - Scene ${setup.sceneNumber || '1'} (${setup.name})`,
    headers.join(','),
    ...rows.map((row) => row.join(',')),
  ].join('\r\n');

  // A shot list is opened in Excel, so it carries the BOM.
  downloadCsv(
    csvContent,
    `ShotList_Scene_${safeFileName(setup.sceneNumber, '1')}_${safeFileName(setup.name, 'Scene')}.csv`,
    { excelBom: true },
  );
}

/** Exports every setup / scene in the project into a single CSV workbook. */
export function exportProjectToCsv(project: Project, script?: ShotListScriptSource): void {
  const headers = [
    'Project',
    'Scene',
    'Shot #',
    'Shot Name / Subject',
    'Camera',
    'Shot Size',
    'Lens (mm)',
    'Camera Angle',
    'Movement',
    'Status',
    'Takes',
    'Est Duration (s)',
    'Framing & Action Notes',
    'Equipment Notes',
    ...(script ? ['Script'] : []),
  ];

  const rows: string[] = [];
  project.setups.forEach((setup: SceneSetup) => {
    const setupCameras = (setup.elements || []).filter((e) => e.type === 'camera') as CameraElement[];
    const setupCamById = new Map(setupCameras.map((c) => [c.id, c]));
    setup.shots.forEach((shot: Shot) => {
      rows.push(
        [
          `"${project.title}"`,
          `"${setup.sceneNumber || shot.sceneNumber || '1'}"`,
          `"${shot.shotNumber || ''}"`,
          `"${(shot.name || '').replace(/"/g, '""')}"`,
          `"${shot.cameraLabel || ''}"`,
          `"${shot.shotSize || ''}"`,
          `"${shot.lensMm ? `${shot.lensMm}mm` : ''}"`,
          `"${shot.cameraAngle || ''}"`,
          `"${effectiveMovement(shot, setupCamById.get(shot.cameraId))}"`,
          `"${shot.status || 'planned'}"`,
          `"${shot.takesCount || 0}"`,
          `"${shot.estDurationSeconds || 0}"`,
          `"${(shot.framingDescription || '').replace(/"/g, '""')}"`,
          `"${(shot.equipmentNotes || '').replace(/"/g, '""')}"`,
          ...(script ? [scriptCell(shot, script)] : []),
        ].join(',')
      );
    });
  });

  const csvContent = [
    `# Open Shot Designer Full Production Shot List - ${project.title}`,
    headers.join(','),
    ...rows,
  ].join('\r\n');

  downloadCsv(csvContent, `${safeFileName(project.title, 'Production')}_Full_ShotList.csv`, {
    excelBom: true,
  });
}
