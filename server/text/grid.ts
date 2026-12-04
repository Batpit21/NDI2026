// Draws a room grid (SPEC 5.2) for the terminal. Each tile is two columns
// wide so the room keeps its proportions (38 tiles -> 76 columns).
import type { Paint, Palette, Style } from './ansi.ts';
import type { Room } from './data.ts';
import type { Ctx } from './layout.ts';
import type { Pos } from './maze.ts';
import { isDoor, isExhibit } from './legend.ts';

/** An unexplored tile (fog of war). */
export const FOG = '░░';

const WALL_COLOR: Record<string, Style> = {
	hall: 'white',
	floor1: 'cyan',
	floor2: 'green',
	floor3: 'blue',
	floor4: 'magenta',
	retro16: 'gray'
};

export function renderGrid(
	ctx: Ctx,
	room: Room,
	opts: { player?: Pos | null; trail?: Pos[]; visible?: (x: number, y: number) => boolean } = {}
): string[] {
	const { c } = ctx;
	const wall = c[WALL_COLOR[room.theme?.palette ?? 'hall'] ?? 'white'];
	const trail = new Set((opts.trail ?? []).map((p) => `${p.x},${p.y}`));
	const p = opts.player;

	return room.grid.map((row, y) => {
		let line = '  ';
		[...row].forEach((ch, x) => {
			if (p && p.x === x && p.y === y) line += c.bold(c.brightMagenta('@ '));
			else if (opts.visible && !opts.visible(x, y)) line += c.gray(FOG);
			else line += tile(c, wall, ch, trail.has(`${x},${y}`));
		});
		return line.replace(/\s+$/, '');
	});
}

function tile(c: Palette, wall: Paint, ch: string, walked: boolean): string {
	switch (ch) {
		case '#':
		case '%': // destructible looks exactly like a wall in curl
			return wall('██');
		case '.':
		case '@':
		case '?': // anomaly zone is invisible
			return walked ? c.gray('· ') : '  ';
		case '^':
			return c.brightGreen('▲ ');
		case 'v':
			return c.brightGreen('▼ ');
		case 'X':
			return c.bold(c.brightYellow('★ '));
		default:
			if (isDoor(ch)) return c.bold(c.brightCyan(ch + ' '));
			if (isExhibit(ch)) return c.yellow('◆ ');
			return '  ';
	}
}

/** Legend line under the grid. */
export function legend(ctx: Ctx): string {
	const { c } = ctx;
	return (
		'  ' +
		[
			c.bold(c.brightMagenta('@')) + ' toi',
			c.bold(c.brightCyan('1-9')) + ' porte',
			c.yellow('◆') + ' objet',
			c.brightGreen('▲▼') + ' escalier',
			c.bold(c.brightYellow('★')) + ' sortie',
			c.gray('░') + ' inconnu'
		].join(c.gray(' · '))
	);
}
