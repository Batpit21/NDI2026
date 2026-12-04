// Grid legend (SPEC 5.2), in one place for the curl screens, the curl maze and
// the visit pages. One character = one tile.
//   #  wall               %  breakable wall (looks like a wall)
//   .  floor              @  spawn            ?  anomaly zone (invisible)
//   1-9 door (plaque)     ^ / v  stairs up / down    X  exit (floor 4)
//   a-z exhibit plinth, except v (the down staircase)

export const WALL = '#';
export const BREAKABLE = '%';
export const SPAWN = '@';
export const ANOMALY = '?';
export const STAIRS_UP = '^';
export const STAIRS_DOWN = 'v';
export const EXIT = 'X';

/** A door, its plaque number is the character. */
export const DOOR_RE = /^[1-9]$/;
/** An exhibit plinth: a lowercase letter, but not v (stairs down). */
export const EXHIBIT_RE = /^[a-uw-z]$/;

export const isDoor = (ch: string | undefined): ch is string => !!ch && DOOR_RE.test(ch);
export const isExhibit = (ch: string | undefined): ch is string => !!ch && EXHIBIT_RE.test(ch);
/** Walls and breakable walls block; so does anything outside the grid. */
export const isWall = (ch: string | undefined): boolean =>
	ch === WALL || ch === BREAKABLE || ch === undefined || ch === ' ';
