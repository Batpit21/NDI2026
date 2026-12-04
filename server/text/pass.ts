// Room keys for the curl labyrinth. Rooms are closed except the hall: you get
// into one only through its door or staircase. Stepping on it gives a key, a
// signature of (room, where you came from, plaques just crossed), passed back
// with `curl -d from=... -d key=...`. Stateless: nothing is stored per player,
// and a key cannot be made up without the server's secret.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Rooms anyone can open: the hall, where the game starts. */
export const OPEN_ROOMS = new Set(['0:1']);
export const ENTRY_ROOM = '0:1';

const KEY_LENGTH = 10; // base64url characters, 60 bits

/**
 * The signing secret: $MAZE_SECRET, else a random one created once in
 * $DATA_DIR (default storage/, P1's persistent volume) so keys survive deploys.
 */
function loadSecret(): string {
	if (process.env.MAZE_SECRET) return process.env.MAZE_SECRET;
	const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
	const dir = process.env.DATA_DIR || path.join(root, 'storage');
	const file = path.join(dir, 'maze.secret');
	try {
		return fs.readFileSync(file, 'utf8').trim();
	} catch {
		const secret = crypto.randomBytes(32).toString('base64url');
		try {
			fs.mkdirSync(dir, { recursive: true });
			fs.writeFileSync(file, secret + '\n', { mode: 0o600, flag: 'wx' });
			return secret;
		} catch {
			// Another process created it first, or the disk is read-only.
			return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : secret;
		}
	}
}

let secret: string | null = null;

/** The key that opens `room` for someone coming from `from` after crossing `via`. */
export function keyFor(room: string, from: string | null, via: number[] = []): string {
	secret ??= loadSecret();
	return crypto
		.createHmac('sha256', secret)
		.update(`${room}|${from ?? ''}|${via.join(',')}`)
		.digest('base64url')
		.slice(0, KEY_LENGTH);
}

/** Is `key` the right one? Constant-time comparison. */
export function checkKey(room: string, from: string | null, via: number[], key: string | null): boolean {
	if (!key || key.length !== KEY_LENGTH) return false;
	const expected = Buffer.from(keyFor(room, from, via));
	const given = Buffer.from(key);
	return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** Can this visitor see the room? */
export function canEnter(room: string, from: string | null, via: number[], key: string | null): boolean {
	return OPEN_ROOMS.has(room) || checkKey(room, from, via, key);
}
