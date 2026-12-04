import { clean, pad, truncate } from './ansi.js';
import { screen, title } from './layout.js';
import { allFloors } from './data.js';

const CELL = 16;

/**
 * /carte: every floor as a cut-away of the building. The terminal remembers
 * the hidden floor -1 and draws it in pale grey (anomaly A2).
 * @param {import('./layout.js').Ctx} ctx
 */
export function renderMap(ctx) {
	const { c, museum } = ctx;
	const floors = allFloors(museum);
	const inner = 1 + 10 + 3 + CELL * 3 + 3 * 2 + 1; // between the outer walls
	const body = [...title(ctx, 'Plan du musée'), ''];

	body.push('      ' + c.brightCyan('╱' + '▔'.repeat(inner) + '╲'));
	for (const f of floors) {
		const paint = f.hidden
			? (/** @type {string} */ s) => c.gray(c.dim(s))
			: (/** @type {string} */ s) => s;
		const cells = [0, 1, 2].map((i) => {
			const id = f.rooms[i];
			if (!id) return ' '.repeat(CELL);
			const room = museum.rooms?.[id];
			const mark = room?.grid?.some((/** @type {string} */ r) => r.includes('X'))
				? '★'
				: room?.stairs
					? '↕'
					: ' ';
			return pad(`${mark}${id} ${truncate(clean(room?.title ?? '…'), CELL - id.length - 2)}`, CELL);
		});
		const line =
			pad(String(f.id), 3, 'right') +
			' ┃ ' +
			pad(clean(f.label), 10) +
			' │ ' +
			cells.join(' │ ') +
			' ┃';
		body.push('  ' + (f.hidden ? paint(line) : c.bold(line.slice(0, 3)) + line.slice(3)));
		if (f !== floors[floors.length - 1]) {
			const nextHidden = floors[floors.indexOf(f) + 1].hidden;
			const sep = '┣' + (nextHidden ? '┄' : '━').repeat(inner) + '┫';
			body.push('      ' + (nextHidden ? paint(sep) : c.gray(sep)));
		}
	}
	body.push('      ' + c.gray('┗' + '━'.repeat(inner) + '┛'));
	body.push('', '  ' + c.gray('↕ escalier   ★ sortie'));

	return screen(ctx, {
		subtitle: 'carte',
		body,
		next: [
			['/etages', 'Les étages'],
			['/etage/0/salle/1', 'Entrer dans le hall']
		]
	});
}
