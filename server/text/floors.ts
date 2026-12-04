import { clean, pad, truncate } from './ansi.ts';
import { screen, title, type Command, type Ctx } from './layout.ts';
import { allFloors, getFloor, hasExit, roomCount, visibleFloors, roomPath } from './data.ts';
import { ENTRY_ROOM } from './pass.ts';

/** /etages: table of the 5 visible floors; footer says 17 rooms (A4). */
export function renderFloors(ctx: Ctx): string {
	const { c, museum } = ctx;
	const body = [
		...title(ctx, 'Les étages'),
		'',
		'  ' + c.gray(pad('Étage', 7) + pad('Années', 12) + pad('Salles', 8) + 'Adresse'),
		'  ' + c.gray('─'.repeat(60))
	];
	for (const f of visibleFloors(museum)) {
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
export function renderFloor(ctx: Ctx, f: string): string | null {
	const { c, museum } = ctx;
	const floor = getFloor(museum, f);
	if (!floor) return null;
	const tint = floor.hidden ? c.gray : (s: string) => s;
	const n = floor.rooms.length;
	const body = [
		...title(ctx, `Étage ${floor.id} — ${clean(floor.label)}`),
		'',
		tint('  ' + c.gray(`${n} salle${n > 1 ? 's' : ''}`) + (floor.hidden ? c.gray(' · archive non répertoriée') : ''))
	];
	const next: Command[] = [];
	for (const id of floor.rooms) {
		const room = museum.rooms?.[id];
		body.push('');
		if (!room) {
			body.push(tint('  ' + c.gray(`◇ ${id}  salle en travaux`)));
			continue;
		}
		const n = Object.keys(room.exhibits ?? {}).length;
		const marks = [room.stairs?.up ? '▲' : '', room.stairs?.down ? '▼' : '', hasExit(room) ? '★' : ''].join('');
		body.push(
			tint('  ' + c.yellow('◆ ') + c.bold(pad(id, 6)) + truncate(clean(room.title), 50) + ' ' + c.brightGreen(marks))
		);
		body.push(
			// Exhibit details stay in the room: only how many there are.
			tint('        ' + c.gray(n ? `${n} objet${n > 1 ? 's' : ''} exposé${n > 1 ? 's' : ''}` : '—'))
		);
	}
	if (String(floor.id) === '0') body.push('', '  ' + c.gray('Le hall : départ, classement, ascenseur.'));
	// Rooms open only through their doors: the way in is the hall.
	body.push('', '  ' + c.gray('On entre dans les salles par leurs portes, depuis le hall.'));
	next.push([roomPath(ENTRY_ROOM), 'Le hall d’entrée']);
	next.push(['/etages', 'Tous les étages']);
	return screen(ctx, { subtitle: `étage ${floor.id}`, body, next });
}
