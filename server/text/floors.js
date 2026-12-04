import { clean, pad, truncate } from './ansi.js';
import { screen, title } from './layout.js';
import { allFloors, getFloor, roomCount, visibleFloors, roomPath } from './data.js';

/** /etages: table of the 5 visible floors; footer says 17 rooms (A4). */
export function renderFloors(/** @type {import('./layout.js').Ctx} */ ctx) {
	const { c, museum } = ctx;
	const floors = visibleFloors(museum);
	const body = [
		...title(ctx, 'Les étages'),
		'',
		'  ' + c.gray(pad('Étage', 7) + pad('Années', 12) + pad('Salles', 8) + 'Adresse'),
		'  ' + c.gray('─'.repeat(60))
	];
	for (const f of floors) {
		body.push(
			'  ' +
				c.bold(pad(String(f.id), 7)) +
				c.cyan(pad(clean(f.label), 12)) +
				pad(String(f.rooms.length), 8) +
				c.brightGreen(`/etage/${f.id}`)
		);
	}
	body.push('', '  ' + c.gray('Descendre d’un étage, c’est reculer de dix ans.'));
	return screen(ctx, {
		subtitle: 'étages',
		body,
		next: [
			['/etage/0', 'Le hall'],
			['/etage/1', 'L’étage 1'],
			['/carte', 'Le plan']
		],
		note: `${roomCount(allFloors(museum))} salles`
	});
}

/** /etage/:f: floor card + its rooms. Works for hidden floors too (a secret, not a lock). */
export function renderFloor(/** @type {import('./layout.js').Ctx} */ ctx, /** @type {string} */ f) {
	const { c, museum } = ctx;
	const floor = getFloor(museum, f);
	if (!floor) return null;
	const tint = floor.hidden ? c.gray : (/** @type {string} */ s) => s;
	const body = [
		...title(ctx, `Étage ${floor.id} — ${clean(floor.label)}`),
		'',
		tint(
			'  ' +
				c.gray(`${floor.rooms.length} salle${floor.rooms.length > 1 ? 's' : ''}`) +
				(floor.hidden ? c.gray(' · archive non répertoriée') : '')
		)
	];
	/** @type {Array<[string, string]>} */
	const next = [];
	for (const id of floor.rooms) {
		const room = museum.rooms?.[id];
		body.push('');
		if (!room) {
			body.push(tint('  ' + c.gray(`◇ ${id}  salle en travaux`)));
			continue;
		}
		const ex = Object.values(room.exhibits ?? {});
		const marks = [
			room.stairs?.up ? '▲' : '',
			room.stairs?.down ? '▼' : '',
			room.grid?.some((/** @type {string} */ r) => r.includes('X')) ? '★' : ''
		].join('');
		body.push(
			tint(
				'  ' +
					c.yellow('◆ ') +
					c.bold(pad(id, 6)) +
					truncate(clean(room.title), 50) +
					' ' +
					c.brightGreen(marks)
			)
		);
		body.push(
			tint(
				'        ' +
					c.gray(
						truncate(ex.map((e) => `${clean(e.title)} (${clean(e.year)})`).join(' · ') || '—', 70)
					)
			)
		);
		next.push([roomPath(id), `Salle ${id}`]);
	}
	if (String(floor.id) === '0')
		body.push('', '  ' + c.gray('Le hall : départ, classement, ascenseur.'));
	next.push(['/etages', 'Tous les étages']);
	return screen(ctx, { subtitle: `étage ${floor.id}`, body, next });
}
