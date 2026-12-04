// Draws a room grid (SPEC 5.2) for the terminal. Each tile is two columns
// wide so the room keeps its proportions (38 tiles -> 76 columns).

const WALL_COLOR = /** @type {Record<string, string>} */ ({
	hall: 'white',
	floor1: 'cyan',
	floor2: 'green',
	floor3: 'blue',
	floor4: 'magenta',
	retro16: 'gray'
});

/**
 * @param {import('./layout.js').Ctx} ctx
 * @param {import('./data.js').Room} room
 * @param {{ player?: {x:number,y:number} | null, trail?: Array<{x:number,y:number}> }} [opts]
 * @returns {string[]}
 */
export function renderGrid(ctx, room, opts = {}) {
	const { c } = ctx;
	const wall = /** @type {(s: string) => string} */ (
		c[/** @type {keyof typeof c} */ (WALL_COLOR[room.theme?.palette ?? 'hall'] ?? 'white')]
	);
	const trail = new Set((opts.trail ?? []).map((p) => `${p.x},${p.y}`));
	const p = opts.player;

	return room.grid.map((/** @type {string} */ row, /** @type {number} */ y) => {
		let line = '  ';
		[...row].forEach((ch, x) => {
			if (p && p.x === x && p.y === y) line += c.bold(c.brightMagenta('@ '));
			else line += tile(c, wall, ch, trail.has(`${x},${y}`));
		});
		return line.replace(/\s+$/, '');
	});
}

/**
 * @param {ReturnType<typeof import('./ansi.js').palette>} c
 * @param {(s: string) => string} wall
 * @param {string} ch
 * @param {boolean} walked
 */
function tile(c, wall, ch, walked) {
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
			if (/^[1-9]$/.test(ch)) return c.bold(c.brightCyan(ch + ' '));
			if (/^[a-f]$/.test(ch)) return c.yellow('◆ ');
			return '  ';
	}
}

/** Legend line under the grid. */
export function legend(/** @type {import('./layout.js').Ctx} */ ctx) {
	const { c } = ctx;
	return (
		'  ' +
		[
			c.bold(c.brightMagenta('@')) + ' toi',
			c.bold(c.brightCyan('1-9')) + ' porte',
			c.yellow('◆') + ' objet',
			c.brightGreen('▲▼') + ' escalier',
			c.bold(c.brightYellow('★')) + ' sortie'
		].join(c.gray('  ·  '))
	);
}
