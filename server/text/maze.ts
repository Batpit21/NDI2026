// Stateless maze for the terminal only: /etage/1/salle/2/zzqd replays the
// moves from the spawn point. z = up, q = left, s = down, d = right (AZERTY).
// Walking onto a door, stairs or the exit stops the replay and gives the link
// to the next room. One query param carries what we need across rooms:
//   ?from=1:2,6 -> spawn on the cell that leads back to room 1:2; the
//                  numbers after it are the plaques crossed just before
//                  (secret sequences, e.g. 6 then 7).
// The browser does not use this (the game keeps its own progress).
import type { Room, Sequence } from './data.ts';

export const MAX_MOVES = 400;
export const MOVE_RE = /^[zqsd]+$/;

export interface Pos {
	x: number;
	y: number;
}
export interface Exit {
	kind: 'door' | 'up' | 'down' | 'exit';
	to: string | null;
	plaque?: number;
	sequence?: number[];
}

const DIRS = { z: [0, -1], q: [-1, 0], s: [0, 1], d: [1, 0] } as const;
type Move = keyof typeof DIRS;

export const isWall = (ch: string | undefined): boolean =>
	ch === '#' || ch === '%' || ch === undefined || ch === ' ';
export const isDoor = (ch: string | undefined): boolean => !!ch && /^[1-9]$/.test(ch);

/** Where a cell leads, if anywhere. */
export function exitOf(room: Room, ch: string | undefined): Exit | null {
	if (ch && isDoor(ch)) {
		const door = room.doors?.[ch];
		return { kind: 'door', to: door?.to ?? null, plaque: door?.plaque ?? Number(ch) };
	}
	if (ch === '^') return { kind: 'up', to: room.stairs?.up ?? null };
	if (ch === 'v') return { kind: 'down', to: room.stairs?.down ?? null };
	if (ch === 'X') return { kind: 'exit', to: null };
	return null;
}

function findCell(grid: string[], pred: (ch: string, x: number, y: number) => boolean): Pos | null {
	for (let y = 0; y < grid.length; y++) {
		const row = [...grid[y]];
		for (let x = 0; x < row.length; x++) if (pred(row[x], x, y)) return { x, y };
	}
	return null;
}

/** Spawn: the cell that leads back to `from` if given, otherwise "@", otherwise the first floor cell. */
export function spawnOf(room: Room, from?: string | null): Pos {
	const grid = room.grid;
	if (from) {
		const back = findCell(grid, (ch) => exitOf(room, ch)?.to === from);
		if (back) return back;
	}
	return (
		findCell(grid, (ch) => ch === '@') ?? findCell(grid, (ch) => ch === '.') ?? { x: 1, y: 1 }
	);
}

export interface Run {
	start: Pos;
	pos: Pos;
	trail: Pos[];
	bumps: number;
	used: number;
	ignored: number;
	exit: Exit | null;
	exhibitKey: string | null;
}

/** Replays the moves. */
export function replay(
	room: Room,
	moves: string,
	opts: { from?: string | null; via?: number[]; sequences?: Sequence[] } = {}
): Run {
	const grid = room.grid.map((r) => [...r]);
	const at = (x: number, y: number): string | undefined => grid[y]?.[x];
	let pos = spawnOf(room, opts.from);
	const start = { ...pos };
	let bumps = 0;
	let used = 0;
	let exit: Exit | null = null;
	const trail: Pos[] = [];

	for (const m of moves.slice(0, MAX_MOVES)) {
		used++;
		const [dx, dy] = DIRS[m as Move];
		const nx = pos.x + dx;
		const ny = pos.y + dy;
		const ch = at(nx, ny);
		if (isWall(ch)) {
			bumps++;
			continue;
		}
		pos = { x: nx, y: ny };
		trail.push(pos);
		const e = exitOf(room, ch);
		if (e) {
			exit = e;
			break;
		}
	}

	// Secret sequences: the plaques crossed just before + this one.
	if (exit?.kind === 'door' && exit.plaque != null) {
		const crossed = [...(opts.via ?? []), exit.plaque];
		for (const seq of opts.sequences ?? []) {
			const p = seq.plaques;
			const tail = crossed.slice(-p.length);
			if (tail.length === p.length && p.every((v, i) => tail[i] === v)) {
				exit = { ...exit, to: seq.to, sequence: p };
			}
		}
	}

	const cell = at(pos.x, pos.y);
	const exhibitKey = cell && /^[a-f]$/.test(cell) ? cell : null;
	return {
		start,
		pos,
		trail,
		bumps,
		used,
		ignored: Math.max(0, moves.length - used),
		exit,
		exhibitKey
	};
}

/** The plaques to remember for the next room: just enough for the longest secret sequence. */
export function nextVia(via: number[], plaque: number, sequences: Sequence[] = []): number[] {
	const keep = Math.max(1, ...sequences.map((s) => s.plaques.length)) - 1;
	return keep ? [...via, plaque].slice(-keep) : [];
}

/** Parses "?from=1:2,6" -> { from: "1:2", via: [6] } */
export function parseTrail(s: string | null): { from: string | null; via: number[] } {
	const [first, ...rest] = (s ?? '').split(',');
	const from = /^(-?\d+|x):\d+$/.test(first) ? first : null;
	const via = rest
		.map((v) => parseInt(v, 10))
		.filter((v) => Number.isInteger(v) && v >= 1 && v <= 99)
		.slice(-4);
	return { from, via: from ? via : [] };
}

/** Builds "?from=1:2,6" (or "" when there is nothing to carry). */
export function trailQuery(from: string | null | undefined, via: number[] = []): string {
	return from ? `?from=${[from, ...via].join(',')}` : '';
}

/**
 * Shortest z/q/s/d path from `from` to `to`, avoiding walls and exits (BFS).
 * Used to give a short "continue from here" link.
 */
export function shortestPath(room: Room, from: Pos, to: Pos): string | null {
	const grid = room.grid.map((r) => [...r]);
	const key = (x: number, y: number) => `${x},${y}`;
	const seen = new Map<string, string>([[key(from.x, from.y), '']]);
	const queue: Pos[] = [from];
	while (queue.length) {
		const p = queue.shift()!;
		const here = seen.get(key(p.x, p.y))!;
		if (p.x === to.x && p.y === to.y) return here;
		for (const [m, [dx, dy]] of Object.entries(DIRS)) {
			const x = p.x + dx;
			const y = p.y + dy;
			const ch = grid[y]?.[x];
			if (isWall(ch) || seen.has(key(x, y))) continue;
			if (exitOf(room, ch) && !(x === to.x && y === to.y)) continue;
			seen.set(key(x, y), here + m);
			queue.push({ x, y });
		}
	}
	return null;
}
