// Reads data/museum.json (owned by P6) and offers small read-only helpers.
// Falls back to a local fixture while the real file does not exist yet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sample from './sample-museum.json' with { type: 'json' };

/** Shapes of data/museum.json (SPEC 5.1). */
export interface Exhibit {
	title: string;
	year: number | string;
	text: string;
	fact?: string;
	anomaly?: string;
}
export interface Door {
	plaque: number;
	to: string;
	effects?: string[];
	rotateEvery?: number;
}
export interface Room {
	floor: number | string;
	number: number;
	title: string;
	theme?: { palette?: string; background?: string; music?: string };
	grid: string[];
	doors?: Record<string, Door>;
	stairs?: { up?: string; down?: string };
	secretWalls?: number[][];
	exhibits?: Record<string, Exhibit>;
	events?: unknown[];
}
export type RoomWithId = Room & { id: string };
export interface Floor {
	id: number;
	label: string;
	hidden?: boolean;
	palette?: string;
	music?: string;
	rooms: string[];
}
export interface Sequence {
	plaques: number[];
	to: string;
}
export interface Museum {
	version: number;
	title: string;
	countdownSeconds: number;
	floors: Floor[];
	rooms: Record<string, Room>;
	sequences?: Sequence[];
}
export interface GuestbookEntry {
	pseudo: string;
	message: string;
	at?: number;
}
/** What the screens need from P1's store (server/store.js). */
export interface Store {
	getGuestbook(roomId: string, limit?: number): GuestbookEntry[] | Promise<GuestbookEntry[]>;
	addGuestbook(
		roomId: string,
		input: { pseudo?: unknown; message?: unknown }
	): Promise<{ ok: boolean; error?: string }>;
	/** top 10, by score | time | doors */
	getLeaderboard(by: string): ScoreEntry[] | Promise<ScoreEntry[]>;
}
export interface ScoreEntry {
	pseudo: string;
	score: number;
	timeMs: number;
	doors: number;
	foundArchive: boolean;
}

// SPEC 5.1 says data/museum.json; P6 keeps it in server/data/. First one found wins.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CANDIDATES = [path.resolve(HERE, '../data/museum.json'), path.resolve(HERE, '../../data/museum.json')];
const museumPath = () => CANDIDATES.find((p) => fs.existsSync(p)) ?? CANDIDATES[0];

let cache: { mtimeMs: number; data: Museum } | null = null;

/** The whole museum, re-read when the file changes on disk. */
export function loadMuseum(): Museum {
	try {
		const file = museumPath();
		const { mtimeMs } = fs.statSync(file);
		if (!cache || cache.mtimeMs !== mtimeMs) {
			cache = { mtimeMs, data: JSON.parse(fs.readFileSync(file, 'utf8')) as Museum };
		}
		return cache.data;
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error('[text] museum.json:', err);
		return sample as unknown as Museum;
	}
}

export function getRoom(museum: Museum, f: string | number, n: string | number): RoomWithId | null {
	const id = `${f}:${n}`;
	const room = museum.rooms?.[id];
	return room ? { id, ...room } : null;
}

export function getFloor(museum: Museum, f: string | number): Floor | null {
	return museum.floors.find((fl) => String(fl.id) === String(f)) ?? null;
}

/** Floors shown to the web (no hidden ones), top floor first. */
export function visibleFloors(museum: Museum): Floor[] {
	return sortFloors(museum.floors.filter((f) => !f.hidden));
}

/** Every floor including hidden ones, top floor first. */
export function allFloors(museum: Museum): Floor[] {
	return sortFloors(museum.floors);
}

function sortFloors(floors: Floor[]): Floor[] {
	return [...floors].sort((a, b) => b.id - a.id);
}

/** Number of rooms on the given floors (A4: 15 on the web, 17 in the terminal). */
export function roomCount(floors: Floor[]): number {
	return floors.reduce((n, f) => n + f.rooms.length, 0);
}

/** "1:2" -> { floor: "1", number: "2" } */
export function splitRoomId(id: string): { floor: string; number: string } {
	const i = id.lastIndexOf(':');
	return { floor: id.slice(0, i), number: id.slice(i + 1) };
}

/** Public path of a room: "/etage/1/salle/2". */
export function roomPath(id: string): string {
	const { floor, number } = splitRoomId(id);
	return `/etage/${floor}/salle/${number}`;
}

/** Does the room hold the exit (X)? */
export function hasExit(room: Room | undefined): boolean {
	return room?.grid?.some((r) => r.includes('X')) ?? false;
}
