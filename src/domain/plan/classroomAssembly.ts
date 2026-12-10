import type { FloorPlanElement, PropElement, WallElement, WindowElement } from '../../types';

export const CLASSROOM_REFERENCE_UNITS_PER_METRE = 30;
export const CLASSROOM_STUDENT_DESK_WIDTH = 22;

const wall = (id: string, x: number, y: number, x2: number, y2: number): WallElement => ({
  id, type: 'wall', name: 'Classroom wall', x, y, x2, y2, rotation: 0, locked: false, thickness: 5, heightMm: 3000,
});

const furniture = (id: string, name: string, propType: PropElement['propType'], x: number, y: number,
  width: number, height: number, color: string): PropElement => ({
  id, name, type: 'prop', propType, x, y, width, height, color, rotation: 0, locked: false, showLabel: false,
});

const window = (id: string, y: number): WindowElement => ({
  id, type: 'window', name: 'Classroom window', hostWallId: 'class-right',
  x: 270, y, width: 42, depth: 5, rotation: 90, locked: false, beamVisible: false,
});

/** 9 m × 8 m at the default plan scale of 30 units per metre. */
export const classroomElements: FloorPlanElement[] = [
  wall('class-front', 0, 0, 270, 0),
  wall('class-right', 270, 0, 270, 240),
  wall('class-back', 270, 240, 0, 240),
  wall('class-left', 0, 240, 0, 0),
  { id: 'class-door', type: 'door', name: 'Classroom entrance', x: 0, y: 55, width: 30,
    hostWallId: 'class-left', rotation: 90, swingAngle: 90, swingDirection: 'left', locked: false, isOpen: true },
  window('class-window-front', 56),
  window('class-window-middle', 118),
  window('class-window-back', 180),
  furniture('teacher-desk', 'Teacher desk', 'desk', 170, 35, 44, 21, '#a47148'),
  furniture('teacher-chair', 'Teacher chair', 'chair', 170, 15, 15, 15, '#334155'),
  furniture('class-bookshelf', 'Classroom bookshelf', 'bookshelf', 249, 218, 29, 13, '#805d3f'),
  { id: 'class-board', name: 'Whiteboard', type: 'shape', shapeType: 'rectangle', x: 116, y: 7,
    width: 88, height: 5, rotation: 0, color: '#f1f5f9', strokeColor: '#475569', strokeWidth: 1,
    label: 'Whiteboard', filled: true, locked: false },
  ...[82, 119, 156, 193].flatMap((y, row) => [29, 65, 101, 169, 205, 241].flatMap((x, column) => {
    const seat = row * 6 + column + 1;
    return [
      furniture(`student-desk-${seat}`, `Student desk ${seat}`, 'desk', x, y, CLASSROOM_STUDENT_DESK_WIDTH, 14, '#c39a6b'),
      furniture(`student-chair-${seat}`, `Student chair ${seat}`, 'chair', x, y + 15, 13, 13, '#475569'),
    ];
  })),
];
