// Data for the HTML visit pages. Same museum.json, same helpers as the
// terminal screens, so both always show the same content.
import { loadMuseum, getRoom, getFloor, visibleFloors, roomCount, roomPath } from '../text/data.js';
import { replay, spawnOf, nextVia, trailQuery, parseTrail, shortestPath } from '../text/maze.js';
import { stubStore } from '../text/store-stub.js';
import { TIPS, SHARK } from '../text/misc.js';
import { PITCH } from '../text/home.js';

// TODO(P1): swap for the real store (same interface).
export const store = stubStore;

/** Minimal room summary for lists. */
function summary(/** @type {import('../text/data.js').Museum} */ museum, /** @type {string} */ id) {
	const room = museum.rooms?.[id];
	if (!room)
		return { id, path: roomPath(id), title: null, exhibits: [], stairs: false, exit: false };
	return {
		id,
		path: roomPath(id),
		title: room.title,
		exhibits: Object.values(room.exhibits ?? {}).map((e) => ({
			title: e.title,
			year: e.year
		})),
		stairs: !!room.stairs,
		exit: room.grid?.some((/** @type {string} */ r) => r.includes('X')) ?? false
	};
}

export function floorsPage() {
	const museum = loadMuseum();
	const floors = visibleFloors(museum);
	return {
		title: museum.title,
		pitch: PITCH.join(' '),
		roomCount: roomCount(floors), // the hall plaque says 15 (anomaly A4)
		floors: floors.map((f) => ({
			id: f.id,
			label: f.label,
			rooms: f.rooms.map((/** @type {string} */ id) => summary(museum, id))
		}))
	};
}

/** @param {string} f */
export function floorPage(f) {
	const museum = loadMuseum();
	const floor = getFloor(museum, f);
	if (!floor) return null;
	return {
		id: floor.id,
		label: floor.label,
		hidden: !!floor.hidden,
		roomCount: roomCount(visibleFloors(museum)),
		rooms: floor.rooms.map((/** @type {string} */ id) => summary(museum, id))
	};
}

/**
 * @param {string} f @param {string} n @param {string} moves @param {string|null} fromParam
 */
export async function roomPage(f, n, moves, fromParam) {
	const museum = loadMuseum();
	const room = getRoom(museum, f, n);
	if (!room) return null;
	const floor = getFloor(museum, room.floor);
	const { from, via } = parseTrail(fromParam);
	const start = spawnOf(room, from);
	const run = moves ? replay(room, moves, { from, via, sequences: museum.sequences }) : null;
	const pos = run?.pos ?? start;
	const query = trailQuery(from, via);
	const path = roomPath(room.id);
	// Canonical moves to stand where we are (keeps URLs short).
	const here = moves ? (shortestPath(room, start, pos) ?? moves) : '';

	/** @type {null | { kind: string, to: string|null, plaque?: number, sequence?: number[], title?: string, href?: string }} */
	let exit = null;
	if (run?.exit) {
		const e = run.exit;
		const target = e.to ? museum.rooms?.[e.to] : null;
		const v =
			e.kind === 'door' && e.plaque != null && !e.sequence
				? nextVia(via, e.plaque, museum.sequences)
				: [];
		exit = {
			...e,
			title: target?.title,
			href: e.to && target ? roomPath(e.to) + trailQuery(room.id, v) : undefined
		};
	}

	return {
		id: room.id,
		title: room.title,
		floor: floor
			? { id: floor.id, label: floor.label, hidden: !!floor.hidden }
			: { id: room.floor, label: '?', hidden: true },
		palette: room.theme?.palette ?? 'hall',
		grid: room.grid,
		player: pos,
		trail: run?.trail ?? [],
		steps: run?.trail.length ?? 0,
		bumps: run?.bumps ?? 0,
		exhibitKey: run?.exhibitKey ?? null,
		exit,
		exhibits: Object.entries(room.exhibits ?? {}).map(([key, e]) => ({
			key,
			...e
		})),
		path,
		move: Object.fromEntries(['z', 'q', 's', 'd'].map((m) => [m, `${path}/${here}${m}${query}`])),
		reset: path + query,
		guestbook: await store.getGuestbook(room.id, 20)
	};
}

export function mapPage() {
	return floorsPage();
}

/** @param {string} by */
export async function leaderboardPage(by) {
	const b = ['score', 'time', 'doors'].includes(by) ? by : 'score';
	return { by: b, entries: await store.getLeaderboard(b) };
}

export function sharkPage() {
	return { shark: SHARK, tip: TIPS[Math.floor(Math.random() * TIPS.length)] };
}
