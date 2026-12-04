// Data for the HTML visit pages. Same museum.json, same helpers as the
// terminal screens, so both always show the same content. No maze here: the
// zqsd URLs are a terminal thing, the browser plays the game.
import {
	loadMuseum,
	getRoom,
	getFloor,
	visibleFloors,
	roomCount,
	roomPath,
	hasExit,
	type Museum
} from '../text/data.ts';
import { spawnOf } from '../text/maze.ts';
import { store as p1Store } from '../store.js';
import type { Store } from '../text/data.ts';
import { TIPS } from '../text/misc.ts';
import { SHARK, SHARK_CAPTION } from '../text/shark.ts';
import { PITCH } from '../text/pitch.ts';

// P1's persistent store (server/store.js).
export const store: Store = p1Store;

export interface RoomSummary {
	id: string;
	path: string;
	title: string | null;
	exhibits: Array<{ title: string; year: number | string }>;
	stairs: boolean;
	exit: boolean;
}

/** Minimal room summary for lists. */
function summary(museum: Museum, id: string): RoomSummary {
	const room = museum.rooms?.[id];
	if (!room) return { id, path: roomPath(id), title: null, exhibits: [], stairs: false, exit: false };
	return {
		id,
		path: roomPath(id),
		title: room.title,
		exhibits: Object.values(room.exhibits ?? {}).map((e) => ({ title: e.title, year: e.year })),
		stairs: !!room.stairs,
		exit: hasExit(room)
	};
}

export function floorsPage() {
	const museum = loadMuseum();
	const floors = visibleFloors(museum);
	return {
		title: museum.title,
		pitch: PITCH.join(' '),
		roomCount: roomCount(floors), // the hall plaque says 15 (anomaly A4)
		floors: floors.map((f) => ({ id: f.id, label: f.label, rooms: f.rooms.map((id) => summary(museum, id)) }))
	};
}

export function floorPage(f: string) {
	const museum = loadMuseum();
	const floor = getFloor(museum, f);
	if (!floor) return null;
	return {
		id: floor.id,
		label: floor.label,
		hidden: !!floor.hidden,
		roomCount: roomCount(visibleFloors(museum)),
		rooms: floor.rooms.map((id) => summary(museum, id))
	};
}

export async function roomPage(f: string, n: string) {
	const museum = loadMuseum();
	const room = getRoom(museum, f, n);
	if (!room) return null;
	const floor = getFloor(museum, room.floor);
	return {
		id: room.id,
		title: room.title,
		floor: floor
			? { id: floor.id, label: floor.label, hidden: !!floor.hidden }
			: { id: room.floor, label: '?', hidden: true },
		palette: room.theme?.palette ?? 'hall',
		grid: room.grid,
		spawn: spawnOf(room),
		exhibits: Object.entries(room.exhibits ?? {}).map(([key, e]) => ({ key, ...e })),
		path: roomPath(room.id),
		guestbook: await store.getGuestbook(room.id, 20)
	};
}

export function mapPage() {
	return floorsPage();
}

export async function leaderboardPage(by: string) {
	const b = ['score', 'time', 'doors'].includes(by) ? by : 'score';
	return { by: b, entries: await store.getLeaderboard(b) };
}

export function sharkPage() {
	return { shark: [...SHARK, '', SHARK_CAPTION], tip: TIPS[Math.floor(Math.random() * TIPS.length)] };
}
