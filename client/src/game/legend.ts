// Grid legend (SPEC 5.2), the same as server/text/legend.ts: one character = one tile.
export const WALL = '#';
export const BREAKABLE = '%';
export const SPAWN = '@';
export const ANOMALY = '?';
export const STAIRS_UP = '^';
export const STAIRS_DOWN = 'v';
export const EXIT = 'X';

export const isDoor = (ch: string | undefined): ch is string => !!ch && /^[1-9]$/.test(ch);
/** Exhibit plinths: lowercase letters, except v (stairs down). */
export const isExhibit = (ch: string | undefined): ch is string => !!ch && /^[a-uw-z]$/.test(ch);
export const isStairs = (ch: string | undefined): boolean => ch === STAIRS_UP || ch === STAIRS_DOWN;
/** Walls and breakable walls block the player; so does outside the grid. */
export const blocks = (ch: string | undefined): boolean => ch === undefined || ch === WALL || ch === BREAKABLE || ch === ' ';
