export const SHOT_LIST_BOARD_SIZES = ['S', 'M', 'L', 'XL'] as const;
export type ShotListBoardSize = (typeof SHOT_LIST_BOARD_SIZES)[number];
