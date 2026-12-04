#!/usr/bin/env node
// Fails if any terminal screen is wider than 80 columns (after stripping ANSI)
// or does not end with a newline. Renders every screen, every room, with and
// without colours, plus a few maze runs. Usage: node scripts/check-width.js [-v]
import { stripAnsi, width, WIDTH } from '../server/text/ansi.js';
import { makeCtx } from '../server/text/layout.js';
import { loadMuseum, getRoom, allFloors } from '../server/text/data.js';
import { renderHome } from '../server/text/home.js';
import { renderFloors, renderFloor } from '../server/text/floors.js';
import { renderRoom } from '../server/text/room.js';
import { renderMap } from '../server/text/map.js';
import {
	renderHelp,
	renderLeaderboard,
	renderShark,
	renderGuestbookResult,
	renderNotFound,
	TIPS
} from '../server/text/misc.js';
import { renderIntro } from '../server/text/intro.js';

const verbose = process.argv.includes('-v');
const museum = loadMuseum();
const BASES = ['http://localhost:5173', 'https://musee-souvenirs.example'];

const longMsg = {
	pseudo: 'abcdefghijklmnop',
	message: 'x'.repeat(60) + ' ' + 'très long message '.repeat(5)
};
const guestbook = [longMsg, { pseudo: 'jury', message: 'bravo' }, longMsg];
const board = Array.from({ length: 10 }, (_, i) => ({
	pseudo: 'joueur_' + 'x'.repeat(i),
	score: 99999 - i,
	timeMs: 419000,
	doors: 123,
	foundArchive: i % 2 === 0
}));

/** @type {Array<[string, string]>} */
const screens = [];
for (const base of BASES) {
	for (const color of [true, false]) {
		const ctx = makeCtx({ base, color, museum });
		const tag = `${color ? 'color' : 'nocolor'} ${base}`;
		screens.push([`home ${tag}`, renderHome(ctx)]);
		screens.push([`aide ${tag}`, renderHelp(ctx)]);
		screens.push([`etages ${tag}`, renderFloors(ctx)]);
		screens.push([`carte ${tag}`, renderMap(ctx)]);
		screens.push([`404 ${tag}`, renderNotFound(ctx, '/' + 'n'.repeat(120))]);
		for (const by of ['score', 'time', 'doors'])
			screens.push([`classement ${by} ${tag}`, renderLeaderboard(ctx, board, by)]);
		screens.push([`classement vide ${tag}`, renderLeaderboard(ctx, [], 'score')]);
		TIPS.forEach((_, i) => screens.push([`requin ${i} ${tag}`, renderShark(ctx, i)]));
		for (const f of allFloors(museum))
			screens.push([
				`etage ${f.id} ${tag}`,
				/** @type {string} */ (renderFloor(ctx, String(f.id)))
			]);
		for (const id of Object.keys(museum.rooms)) {
			const i = id.lastIndexOf(':');
			const room = getRoom(museum, id.slice(0, i), id.slice(i + 1));
			if (!room) continue;
			screens.push([`salle ${id} ${tag}`, renderRoom(ctx, room, { guestbook })]);
			for (const moves of [
				'd',
				'dddddddddddddddddddddddddddddddddddddd',
				'sssszzzzqqqqdddd',
				'sdsdsdsdsdsdsdsdsdsdsdsdsdsdsd',
				'q'.repeat(500)
			]) {
				screens.push([
					`salle ${id}/${moves.slice(0, 12)} ${tag}`,
					renderRoom(ctx, room, { moves, via: [6], guestbook })
				]);
			}
			screens.push([
				`livre-dor ok ${id} ${tag}`,
				renderGuestbookResult(ctx, room, { ok: true, guestbook })
			]);
			screens.push([
				`livre-dor err ${id} ${tag}`,
				renderGuestbookResult(ctx, room, {
					ok: false,
					error: 'Pseudo : 3 à 16 caractères parmi A-Z a-z 0-9 _ -',
					guestbook: []
				})
			]);
		}
		renderIntro(ctx).frames.forEach((fr, i) => screens.push([`intro ${i} ${tag}`, fr + '\n']));
	}
}

let failures = 0;
for (const [name, out] of screens) {
	const lines = out.split('\n');
	lines.forEach((line, n) => {
		const w = width(line);
		if (w > WIDTH) {
			failures++;
			console.error(`✘ ${name}: line ${n + 1} is ${w} columns\n  ${stripAnsi(line)}`);
		}
	});
	if (!out.endsWith('\n')) {
		failures++;
		console.error(`✘ ${name}: does not end with a newline`);
	}
	if (verbose) console.log(`✔ ${name}`);
}

if (failures) {
	console.error(`\n${failures} problem(s) in ${screens.length} screens.`);
	process.exit(1);
}
console.log(`✔ ${screens.length} screens, all ≤ ${WIDTH} columns.`);
