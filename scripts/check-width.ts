// Fails if any terminal screen is wider than 80 columns (after stripping ANSI)
// or does not end with a newline. Renders every screen, every room, with and
// without colours, a few maze runs and the door at several light phases.
// Usage: node scripts/check-width.ts [-v]
import { stripAnsi, width, WIDTH } from '../server/text/ansi.ts';
import { makeCtx } from '../server/text/layout.ts';
import { loadMuseum, getRoom, allFloors, type ScoreEntry } from '../server/text/data.ts';
import { renderHome } from '../server/text/home.ts';
import { renderFloors, renderFloor } from '../server/text/floors.ts';
import { renderRoom, renderLocked } from '../server/text/room.ts';
import { renderMap } from '../server/text/map.ts';
import {
	renderHelp,
	renderLeaderboard,
	renderShark,
	renderGuestbookResult,
	renderNotFound,
	TIPS
} from '../server/text/misc.ts';
import { renderIntro } from '../server/text/intro.ts';

const verbose = process.argv.includes('-v');
const museum = loadMuseum();
const BASES = ['http://localhost:3000', 'https://musee-souvenirs.example'];

const longMsg = { pseudo: 'abcdefghijklmnop', message: 'x'.repeat(60) + ' ' + 'très long message '.repeat(5) };
const guestbook = [longMsg, { pseudo: 'jury', message: 'bravo' }, longMsg];
const board: ScoreEntry[] = Array.from({ length: 10 }, (_, i) => ({
	pseudo: 'joueur_' + 'x'.repeat(i),
	score: 99999 - i,
	timeMs: 419000,
	doors: 123,
	foundArchive: i % 2 === 0
}));

const screens: Array<[string, string]> = [];
for (const base of BASES) {
	for (const color of [true, false]) {
		const ctx = makeCtx({ base, color, museum });
		const tag = `${color ? 'color' : 'nocolor'} ${base}`;
		for (const phase of [0, 0.5, 1.3, 7.9]) screens.push([`home phase ${phase} ${tag}`, renderHome(ctx, phase)]);
		screens.push([`aide ${tag}`, renderHelp(ctx)]);
		screens.push([`etages ${tag}`, renderFloors(ctx)]);
		screens.push([`carte ${tag}`, renderMap(ctx)]);
		screens.push([`404 ${tag}`, renderNotFound(ctx, '/' + 'n'.repeat(120))]);
		for (const by of ['score', 'time', 'doors']) screens.push([`classement ${by} ${tag}`, renderLeaderboard(ctx, board, by)]);
		screens.push([`classement vide ${tag}`, renderLeaderboard(ctx, [], 'score')]);
		TIPS.forEach((_, i) => screens.push([`requin ${i} ${tag}`, renderShark(ctx, i)]));
		for (const f of allFloors(museum)) screens.push([`etage ${f.id} ${tag}`, renderFloor(ctx, String(f.id)) ?? '\n']);
		for (const id of Object.keys(museum.rooms)) {
			const i = id.lastIndexOf(':');
			const room = getRoom(museum, id.slice(0, i), id.slice(i + 1));
			if (!room) continue;
			screens.push([`salle ${id} ${tag}`, renderRoom(ctx, room, { guestbook })]);
			screens.push([`salle fermée ${id} ${tag}`, renderLocked(ctx, room)]);
			// With the longest way in (a hidden room id and a plaque) and a key.
			const keyed = { from: '-1:2', via: [12], key: 'ABCDEFGHIJ', guestbook };
			for (const moves of ['', 'd'.repeat(38), 'sd'.repeat(15)])
				screens.push([`salle clé ${id}/${moves.slice(0, 12)} ${tag}`, renderRoom(ctx, room, { ...keyed, moves })]);
			for (const moves of ['d', 'd'.repeat(38), 'sssszzzzqqqqdddd', 'sd'.repeat(15), 'q'.repeat(500)]) {
				screens.push([`salle ${id}/${moves.slice(0, 12)} ${tag}`, renderRoom(ctx, room, { moves, via: [6], guestbook })]);
			}
			screens.push([`livre-dor ok ${id} ${tag}`, renderGuestbookResult(ctx, room, { ok: true, guestbook })]);
			screens.push([
				`livre-dor err ${id} ${tag}`,
				renderGuestbookResult(ctx, room, { ok: false, error: 'Pseudo : 3 à 16 caractères parmi A-Z a-z 0-9 _ -', guestbook: [] })
			]);
		}
		renderIntro(ctx, { durationMs: 4800 }).frames.forEach((fr, i) => screens.push([`intro ${i} ${tag}`, fr + '\n']));
	}
}

let failures = 0;
for (const [name, out] of screens) {
	out.split('\n').forEach((line, n) => {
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
