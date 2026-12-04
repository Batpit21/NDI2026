// The state of one run (une partie): score, countdown, what was visited.
// Numbers from SPEC 6 ("valeurs de départ", P4 tunes them here).

export type Mode = 'chrono' | 'libre';

/** Points table (SPEC 6, "Score et classements"). */
export const POINTS = {
	newRoom: 15,
	exhibit: 20,
	door: 10,
	breakable: 10,
	secretRoom: 67,
	archive: 200,
	perSecondLeft: 5
} as const;

export const SHOT_COOLDOWN_MS = 400;
/** A shot on a load-bearing wall (#) costs this many seconds. */
export const WALL_PENALTY_S = 3;
/** museum:timer:low fires at these seconds left. */
export const TIMER_LOW_AT = [60, 20] as const;
/** museum:player:idle after this long without input, then every time again. */
export const IDLE_S = 30;

export class Run {
	readonly mode: Mode;
	readonly pseudo: string;
	score = 0;
	/** Time played, pauses excluded. Drives the door effect rotation. */
	elapsedMs = 0;
	/** Countdown, the player's memory (chrono mode only). */
	countdownMs: number;
	doors = 0;
	/** Clicks and key presses during the run (sent with the score). */
	clicks = 0;
	readonly floorsVisited = new Set<string>();
	readonly roomsVisited = new Set<string>();
	readonly exhibitsOpened = new Set<string>();
	foundArchive = false;
	/** Plaques crossed, most recent last (secret sequences). */
	plaques: number[] = [];
	readonly timerLowSent = new Set<number>();
	ended = false;

	constructor(mode: Mode, pseudo: string, countdownSeconds: number) {
		this.mode = mode;
		this.pseudo = pseudo;
		this.countdownMs = countdownSeconds * 1000;
	}

	get chrono(): boolean {
		return this.mode === 'chrono';
	}

	get elapsedS(): number {
		return this.elapsedMs / 1000;
	}

	get secondsLeft(): number {
		return Math.max(0, Math.ceil(this.countdownMs / 1000));
	}
}
