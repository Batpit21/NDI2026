import { clean, truncate, wrap, indent, width, WIDTH } from './ansi.js';
import { screen, title, curlFor } from './layout.js';
import { renderGrid, legend } from './grid.js';
import { getFloor, roomPath } from './data.js';
import { replay, spawnOf, nextVia, shortestPath, trailQuery } from './maze.js';

/**
 * Room screen: ASCII grid + exhibits + last 3 guestbook messages.
 * With `moves` it replays them from the spawn (stateless maze).
 * @param {import('./layout.js').Ctx} ctx
 * @param {import('./data.js').RoomWithId} room
 * @param {{ moves?: string, from?: string|null, via?: number[], guestbook?: import('./data.js').GuestbookEntry[] }} [state]
 */
export function renderRoom(ctx, room, state = {}) {
	const { c, museum } = ctx;
	const moves = state.moves ?? '';
	const via = state.via ?? [];
	const floor = getFloor(museum, room.floor);
	const path = roomPath(room.id);
	const query = trailQuery(state.from, via);

	const run = moves
		? replay(room, moves, { from: state.from, via, sequences: museum.sequences })
		: {
				pos: spawnOf(room, state.from),
				trail: [],
				exit: null,
				exhibitKey: null,
				bumps: 0,
				used: 0,
				ignored: 0
			};

	const body = [
		...title(ctx, `Salle ${room.id} — ${clean(room.title)}`),
		'',
		...renderGrid(ctx, room, { player: run.pos, trail: run.trail }),
		'',
		legend(ctx)
	];

	/** @type {Array<[string, string]>} */
	const next = [];

	// What happened during the moves.
	if (moves) {
		const bits = [`${run.trail.length} pas`];
		if (run.bumps) bits.push(`${run.bumps} ${run.bumps > 1 ? 'murs heurtés' : 'mur heurté'}`);
		if (run.ignored)
			bits.push(`${run.ignored} ${run.ignored > 1 ? 'mouvements ignorés' : 'mouvement ignoré'}`);
		body.push('', '  ' + c.gray(bits.join(' · ')));
	}
	if (run.exhibitKey) {
		const ex = room.exhibits?.[run.exhibitKey];
		if (ex)
			body.push(
				'  ' +
					c.yellow('◆ ') +
					'Tu es devant ' +
					c.bold(clean(ex.title)) +
					c.gray(` (${clean(ex.year)})`)
			);
	}
	if (run.exit) body.push(...exitLines(ctx, room, run.exit, via, next));

	// Exhibits
	const exhibits = Object.entries(room.exhibits ?? {});
	if (exhibits.length) {
		body.push(...title(ctx, 'Objets exposés'));
		for (const [key, ex] of exhibits) {
			const here = key === run.exhibitKey;
			body.push('');
			body.push(
				'  ' +
					c.yellow(here ? '◆▸' : '◆ ') +
					' ' +
					c.bold(truncate(clean(ex.title), WIDTH - 16)) +
					c.gray(' · ') +
					c.cyan(clean(ex.year))
			);
			body.push(...indent(wrap(ex.text ?? '', WIDTH - 6), 5));
			if (ex.fact)
				body.push(...indent(wrap('↳ ' + ex.fact, WIDTH - 6), 5).map((l) => c.italic(c.gray(l))));
		}
	}

	// Guestbook
	body.push(...title(ctx, "Livre d'or"));
	const gb = (state.guestbook ?? []).slice(-3);
	if (!gb.length)
		body.push('  ' + c.gray('Personne n’a encore signé. Sois le premier ou la première.'));
	for (const m of gb) body.push(...guestbookLine(ctx, m));

	// Next commands
	if (!run.exit) {
		// Continue from here: the shortest path to the current tile, plus one step.
		const start = spawnOf(room, state.from);
		const sofar = moves ? (shortestPath(room, start, run.pos) ?? moves) : '';
		const cont = `${path}/${sofar || 'd'}${query}`;
		if (width('    ' + curlFor(ctx, cont)) <= WIDTH)
			next.push([cont, moves ? 'Repartir d’ici' : 'Un pas à droite']);
		body.push(
			'',
			'  ' +
				c.gray('Ajoute ') +
				c.bold('z') +
				c.gray('↑ ') +
				c.bold('q') +
				c.gray('← ') +
				c.bold('s') +
				c.gray('↓ ') +
				c.bold('d') +
				c.gray('→ à l’adresse pour te déplacer.')
		);
	}
	next.push([
		`curl -sL -d "pseudo=toi&message=bravo" ${ctx.base}${path}/livre-dor`,
		"Signer le livre d'or"
	]);
	if (floor) next.push([`/etage/${floor.id}`, `L'étage ${floor.id}`]);
	next.push(['/carte', 'Le plan']);

	return screen(ctx, {
		subtitle: floor ? `étage ${floor.id} · ${clean(floor.label)}` : `étage ${room.floor}`,
		body,
		next
	});
}

/** @param {import('./data.js').GuestbookEntry} m */
export function guestbookLine(/** @type {import('./layout.js').Ctx} */ ctx, m) {
	const { c } = ctx;
	const who = clean(m.pseudo).slice(0, 16);
	const msg = wrap(clean(m.message).slice(0, 140), WIDTH - 8 - who.length);
	return msg.map(
		(l, i) => '  ' + (i === 0 ? c.brightBlue(who) + c.gray(' › ') : ' '.repeat(who.length + 3)) + l
	);
}

/**
 * @param {import('./layout.js').Ctx} ctx
 * @param {import('./data.js').RoomWithId} room
 * @param {{ kind: string, to: string|null, plaque?: number, sequence?: number[] }} exit
 * @param {number[]} via
 * @param {Array<[string, string]>} next
 */
function exitLines(ctx, room, exit, via, next) {
	const { c, museum } = ctx;
	const out = [''];
	const target = exit.to ? museum.rooms?.[exit.to] : null;
	if (exit.kind === 'exit') {
		out.push(
			'  ' + c.bold(c.brightYellow('★ Sortie ! Retour vers 2046.')) + ' Tes souvenirs sont sauvés.'
		);
		next.push(['/classement', 'Le classement']);
		return out;
	}
	if (!exit.to || !target) {
		out.push('  ' + c.gray('Cette porte ne mène nulle part. Pour l’instant.'));
		return out;
	}
	const what =
		exit.kind === 'door'
			? `Porte ${exit.plaque}`
			: exit.kind === 'up'
				? 'Escalier ▲'
				: 'Escalier ▼';
	out.push(
		'  ' +
			c.bold(c.brightCyan(what)) +
			' → ' +
			c.bold(clean(target.title)) +
			c.gray(` (salle ${exit.to})`)
	);
	if (exit.sequence)
		out.push('  ' + c.brightMagenta(`Séquence ${exit.sequence.join(' → ')} : la réalité se plie.`));
	const v =
		exit.kind === 'door' && exit.plaque != null && !exit.sequence
			? nextVia(via, exit.plaque, museum.sequences)
			: [];
	next.unshift([roomPath(exit.to) + trailQuery(room.id, v), 'Passer']);
	return out;
}
