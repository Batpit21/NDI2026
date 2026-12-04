// Museum data for the game, from the server's JSON API (SPEC 5.3): the game
// only talks to /api, so it shows the same museum.json as curl and the visit
// pages. Rooms are cached after their first load.
import type { DoorData } from '../systems/effects';
import type { Sequence } from '../systems/sequences';

export interface Exhibit {
	title: string;
	year: number | string;
	text: string;
	fact?: string;
	anomaly?: string;
}

export interface RoomEvent {
	on: string;
	type: string;
	text?: string;
}

export interface Room {
	id: string;
	floor: number | string;
	number: number;
	title: string;
	theme?: { palette?: string; background?: string; music?: string };
	grid: string[];
	doors?: Record<string, DoorData>;
	stairs?: { up?: string; down?: string };
	secretWalls?: number[][];
	exhibits?: Record<string, Exhibit>;
	events?: RoomEvent[];
}

export interface FloorInfo {
	id: number;
	label: string;
	rooms: string[];
}

export interface MuseumInfo {
	title: string;
	countdownSeconds: number;
	floors: FloorInfo[];
	/** Secret door sequences (museum.json > sequences). */
	sequences: Sequence[];
}

export async function loadMuseum(): Promise<MuseumInfo> {
	const res = await fetch('/api/museum', { headers: { accept: 'application/json' } });
	const m = (await res.json()) as MuseumInfo;
	return { ...m, sequences: m.sequences ?? [] };
}

const rooms = new Map<string, Promise<Room | null>>();

/** "1:2" -> the room, or null if it does not exist. */
export function loadRoom(id: string): Promise<Room | null> {
	let p = rooms.get(id);
	if (!p) {
		const [f, n] = splitRoomId(id);
		p = fetch(`/api/rooms/${f}/${n}`, { headers: { accept: 'application/json' } })
			.then((r) => (r.ok ? (r.json() as Promise<Room>) : null))
			.catch(() => null);
		rooms.set(id, p);
	}
	return p;
}

export function splitRoomId(id: string): [string, string] {
	const i = id.lastIndexOf(':');
	return [id.slice(0, i), id.slice(i + 1)];
}

/** The public URL of a room (the game keeps the address bar on it). */
export function roomPath(id: string): string {
	const [f, n] = splitRoomId(id);
	return `/etage/${f}/salle/${n}`;
}
