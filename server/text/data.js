// Reads data/museum.json (owned by P6) and offers small read-only helpers.
// Falls back to a local fixture while the real file does not exist yet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sample from './sample-museum.json' with { type: 'json' };

/**
 * Shapes of data/museum.json (SPEC 5.1).
 * @typedef {{ title: string, year: number|string, text: string, fact?: string, anomaly?: string }} Exhibit
 * @typedef {{ plaque: number, to: string, effects?: string[], rotateEvery?: number }} Door
 * @typedef {{ floor: number|string, number: number, title: string, theme?: { palette?: string, background?: string, music?: string }, grid: string[], doors?: Record<string, Door>, stairs?: { up?: string, down?: string }, secretWalls?: number[][], exhibits?: Record<string, Exhibit>, events?: unknown[] }} Room
 * @typedef {Room & { id: string }} RoomWithId
 * @typedef {{ id: number, label: string, hidden?: boolean, palette?: string, music?: string, rooms: string[] }} Floor
 * @typedef {{ plaques: number[], to: string }} Sequence
 * @typedef {{ version: number, title: string, countdownSeconds: number, floors: Floor[], rooms: Record<string, Room>, sequences?: Sequence[] }} Museum
 * @typedef {{ pseudo: string, message: string, at?: number }} GuestbookEntry
 * @typedef {{ pseudo: string, score: number, timeMs: number, doors: number, foundArchive: boolean }} ScoreEntry
 */

const MUSEUM_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/museum.json');

/** @type {{ mtimeMs: number, data: Museum } | null} */
let cache = null;

/**
 * The whole museum, re-read when the file changes on disk.
 * @returns {Museum}
 */
export function loadMuseum() {
	try {
		const { mtimeMs } = fs.statSync(MUSEUM_PATH);
		if (!cache || cache.mtimeMs !== mtimeMs) {
			cache = {
				mtimeMs,
				// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- JSON.parse
				data: /** @type {Museum} */ (
					/** @type {unknown} */ (JSON.parse(fs.readFileSync(MUSEUM_PATH, 'utf8')))
				)
			};
		}
		return cache.data;
	} catch (err) {
		if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT')
			console.error('[text] museum.json:', err);
		return /** @type {Museum} */ (/** @type {unknown} */ (sample));
	}
}

/**
 * @param {Museum} museum @param {string|number} f @param {string|number} n
 * @returns {RoomWithId | null}
 */
export function getRoom(museum, f, n) {
	const id = `${f}:${n}`;
	const room = museum.rooms?.[id];
	return room ? { id, ...room } : null;
}

/** @param {Museum} museum @param {string|number} f */
export function getFloor(museum, f) {
	return museum.floors.find((fl) => String(fl.id) === String(f)) ?? null;
}

/** Floors shown to the web (no hidden ones), top floor first. */
export function visibleFloors(/** @type {Museum} */ museum) {
	return sortFloors(museum.floors.filter((f) => !f.hidden));
}

/** Every floor including hidden ones, top floor first. */
export function allFloors(/** @type {Museum} */ museum) {
	return sortFloors(museum.floors);
}

function sortFloors(/** @type {Floor[]} */ floors) {
	return [...floors].sort((a, b) => b.id - a.id);
}

/** Number of rooms on the given floors (A4: 15 on the web, 17 in the terminal). */
export function roomCount(/** @type {Floor[]} */ floors) {
	return floors.reduce((n, f) => n + f.rooms.length, 0);
}

/** "1:2" -> { floor: "1", number: "2" } */
export function splitRoomId(/** @type {string} */ id) {
	const i = id.lastIndexOf(':');
	return { floor: id.slice(0, i), number: id.slice(i + 1) };
}

/** Public path of a room: "/etage/1/salle/2". */
export function roomPath(/** @type {string} */ id) {
	const { floor, number } = splitRoomId(id);
	return `/etage/${floor}/salle/${number}`;
}
