import { clean, pad, truncate } from './ansi.ts';
import { screen, title, type Ctx } from './layout.ts';
import { allFloors, hasExit } from './data.ts';

const CELL = 16;

/**
 * /carte: every floor as a cut-away of the building. The terminal remembers
 * the hidden floor -1 and draws it in pale grey (anomaly A2).
 */
export function renderMap(ctx: Ctx): string {
	const { c, museum } = ctx;
	const floors = allFloors(museum);
	const inner = 1 + 10 + 3 + CELL * 3 + 3 * 2 + 1; // between the outer walls
	const body = [...title(ctx, 'Plan du musée'), ''];
	const faint = (s: string) => c.gray(c.dim(s));

	body.push('      ' + c.brightCyan('╱' + '▔'.repeat(inner) + '╲'));
	floors.forEach((f, i) => {
		const cells = [0, 1, 2].map((k) => {
			const id = f.rooms[k];
			if (!id) return ' '.repeat(CELL);
			const room = museum.rooms?.[id];
			const mark = hasExit(room) ? '★' : room?.stairs ? '↕' : ' ';
			return pad(`${mark}${id} ${truncate(clean(room?.title ?? '…'), CELL - id.length - 2)}`, CELL);
		});
		const line = pad(String(f.id), 3, 'right') + ' ┃ ' + pad(clean(f.label), 10) + ' │ ' + cells.join(' │ ') + ' ┃';
		body.push('  ' + (f.hidden ? faint(line) : c.bold(line.slice(0, 3)) + line.slice(3)));
		const below = floors[i + 1];
		if (below) {
			const sep = '┣' + (below.hidden ? '┄' : '━').repeat(inner) + '┫';
			body.push('      ' + (below.hidden ? faint(sep) : c.gray(sep)));
		}
	});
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
