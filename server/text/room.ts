import { clean, truncate, wrap, indent, width, WIDTH } from './ansi.ts';
import { screen, title, curlFor, curlWithFields, type Command, type Ctx } from './layout.ts';
import { renderGrid, legend } from './grid.ts';
import { getFloor, roomPath, type GuestbookEntry, type RoomWithId } from './data.ts';
import { isExhibit } from './legend.ts';
import { replay, spawnOf, nextVia, shortestPath, type Exit, type Pos, type Run } from './maze.ts';
import { keyFor, ENTRY_ROOM } from './pass.ts';

/** Fog of war: you see this many tiles around every tile you have stood on. */
export const SIGHT = 4;

export interface RoomState {
	moves?: string;
	/** where the visitor came from, and the plaques crossed just before */
	from?: string | null;
	via?: number[];
	/** the key that let them in (already checked), echoed in the next links */
	key?: string | null;
	guestbook?: GuestbookEntry[];
}

/** Fields that carry the visitor's way in (empty for the hall entered directly). */
function passFields(from: string | null | undefined, via: number[], key: string | null | undefined): Record<string, string> {
	if (!from || !key) return {};
	return { from: [from, ...via].join(','), key };
}

/** The command that shows `path` with the visitor's way in. */
function roomCommand(ctx: Ctx, path: string, fields: Record<string, string>): string {
	return Object.keys(fields).length ? curlWithFields(ctx, path, fields) : curlFor(ctx, path);
}

/** Does a curl command fit in 80 columns once commandLines breaks it before the URL? */
function fits(cmd: string): boolean {
	const i = cmd.lastIndexOf(' ');
	return width('    ' + cmd) <= WIDTH || (width('    ' + cmd.slice(0, i) + ' \\') <= WIDTH && width('    ' + cmd.slice(i + 1)) <= WIDTH);
}

/**
 * Room screen (curl labyrinth): the grid under a fog of war, the exhibits you
 * have stepped on, the last 3 guestbook messages. `moves` are replayed from
 * the spawn; a door or staircase stops them and gives the keyed command for
 * the next room. The caller has already checked the key.
 */
export function renderRoom(ctx: Ctx, room: RoomWithId, state: RoomState = {}): string {
	const { c, museum } = ctx;
	const moves = state.moves ?? '';
	const via = state.via ?? [];
	const floor = getFloor(museum, room.floor);
	const path = roomPath(room.id);
	const fields = passFields(state.from, via, state.key);

	const start = spawnOf(room, state.from);
	const run: Run = moves
		? replay(room, moves, { from: state.from, via, sequences: museum.sequences })
		: { start, pos: start, trail: [], exit: null, exhibitKey: null, bumps: 0, used: 0, ignored: 0 };

	// Everything the visitor has stood on, for the fog and the exhibits.
	const walked: Pos[] = [start, ...run.trail];
	const visible = (x: number, y: number) => walked.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 <= SIGHT * SIGHT);
	const visited = new Set(walked.map((p) => [...(room.grid[p.y] ?? '')][p.x]).filter(isExhibit));

	const body = [
		...title(ctx, `Salle ${room.id} — ${clean(room.title)}`),
		'',
		...renderGrid(ctx, room, { player: run.pos, trail: run.trail, visible }),
		'',
		legend(ctx)
	];

	const next: Command[] = [];

	// What happened during the moves.
	if (moves) {
		const bits = [`${run.trail.length} pas`];
		if (run.bumps) bits.push(`${run.bumps} ${run.bumps > 1 ? 'murs heurtés' : 'mur heurté'}`);
		if (run.ignored) bits.push(`${run.ignored} ${run.ignored > 1 ? 'mouvements ignorés' : 'mouvement ignoré'}`);
		body.push('', '  ' + c.gray(bits.join(' · ')));
	}
	if (run.exhibitKey) {
		const ex = room.exhibits?.[run.exhibitKey];
		if (ex) body.push('  ' + c.yellow('◆ ') + 'Tu es devant ' + c.bold(clean(ex.title)) + c.gray(` (${clean(ex.year)})`));
	}
	if (run.exit) body.push(...exitLines(ctx, room, run.exit, via, next));

	// Exhibits: details only for the plinths you have stepped on.
	const exhibits = Object.entries(room.exhibits ?? {});
	const seen = exhibits.filter(([key]) => visited.has(key));
	if (exhibits.length) {
		body.push(...title(ctx, 'Objets exposés'));
		for (const [key, ex] of seen) {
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
			if (ex.fact) body.push(...indent(wrap('↳ ' + ex.fact, WIDTH - 6), 5).map((l) => c.italic(c.gray(l))));
		}
		const left = exhibits.length - seen.length;
		if (left) {
			body.push('');
			body.push(
				'  ' +
					c.gray(`${left} objet${left > 1 ? 's' : ''} encore à découvrir : marche sur un `) +
					c.yellow('◆') +
					c.gray(' pour lire sa fiche.')
			);
		}
	}

	// Guestbook
	body.push(...title(ctx, "Livre d'or"));
	const gb = (state.guestbook ?? []).slice(-3);
	if (!gb.length) body.push('  ' + c.gray('Personne n’a encore signé. Sois le premier ou la première.'));
	for (const m of gb) body.push(...guestbookLine(ctx, m));

	// Next commands
	if (!run.exit) {
		// Continue from here: the shortest path to the current tile.
		const sofar = moves ? (shortestPath(room, start, run.pos) ?? moves) : '';
		const cmd = roomCommand(ctx, `${path}/${sofar || 'd'}`, fields);
		if (fits(cmd)) next.push([cmd, moves ? 'Repartir d’ici' : 'Un pas à droite']);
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
	next.push([`curl -sL -d "pseudo=toi&message=bravo" ${ctx.base}${path}/livre-dor`, "Signer le livre d'or"]);
	next.push(['/carte', 'Le plan']);

	return screen(ctx, {
		subtitle: floor ? `étage ${floor.id} · ${clean(floor.label)}` : `étage ${room.floor}`,
		body,
		next
	});
}

/** A closed room: no grid, no title, just the way back to the hall. */
export function renderLocked(ctx: Ctx, room: RoomWithId): string {
	const { c } = ctx;
	return screen(ctx, {
		subtitle: `salle ${room.id}`,
		body: [
			...title(ctx, `Salle ${room.id} — porte fermée`),
			'',
			'  On n’entre dans une salle que par sa porte ou son escalier.',
			'  En marchant dessus, tu obtiens la commande (avec sa clé) pour passer.',
			'',
			'  ' + c.gray('Commence au hall, et avance avec z q s d.')
		],
		next: [
			[roomPath(ENTRY_ROOM), 'Le hall d’entrée'],
			['/aide', 'Aide']
		]
	});
}

export function guestbookLine(ctx: Ctx, m: GuestbookEntry): string[] {
	const { c } = ctx;
	const who = clean(m.pseudo).slice(0, 16);
	const msg = wrap(clean(m.message).slice(0, 140), WIDTH - 8 - who.length);
	return msg.map((l, i) => '  ' + (i === 0 ? c.brightBlue(who) + c.gray(' › ') : ' '.repeat(who.length + 3)) + l);
}

function exitLines(ctx: Ctx, room: RoomWithId, exit: Exit, via: number[], next: Command[]): string[] {
	const { c, museum } = ctx;
	const out = [''];
	const target = exit.to ? museum.rooms?.[exit.to] : null;
	if (exit.kind === 'exit') {
		out.push('  ' + c.bold(c.brightYellow('★ Sortie ! Retour vers 2046.')) + ' Tes souvenirs sont sauvés.');
		next.push(['/classement', 'Le classement']);
		return out;
	}
	if (!exit.to || !target) {
		out.push('  ' + c.gray('Cette porte ne mène nulle part. Pour l’instant.'));
		return out;
	}
	const what = exit.kind === 'door' ? `Porte ${exit.plaque}` : exit.kind === 'up' ? 'Escalier ▲' : 'Escalier ▼';
	out.push('  ' + c.bold(c.brightCyan(what)) + ' → ' + c.bold(clean(target.title)) + c.gray(` (salle ${exit.to})`));
	if (exit.sequence) out.push('  ' + c.brightMagenta(`Séquence ${exit.sequence.join(' → ')} : la réalité se plie.`));
	// The key for the next room: it proves you came through this door.
	const v = exit.kind === 'door' && exit.plaque != null && !exit.sequence ? nextVia(via, exit.plaque, museum.sequences) : [];
	const fields = passFields(room.id, v, keyFor(exit.to, room.id, v));
	next.unshift([roomCommand(ctx, roomPath(exit.to), fields), 'Passer']);
	out.push('  ' + c.gray('La commande « Passer » ci-dessous contient la clé de la salle.'));
	return out;
}
