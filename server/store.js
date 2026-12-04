// Persistent store for scores and guestbooks (SPEC 4: one JSON file on disk,
// no database). Same interface as `Store` in server/text/data.ts, plus addScore:
//   getGuestbook(roomId, limit) -> [{ pseudo, message, at }]   (oldest first)
//   addGuestbook(roomId, { pseudo, message }) -> { ok, error?, entry? }
//   getLeaderboard(by) -> top 10 [{ pseudo, score, timeMs, doors, foundArchive }]
//   addScore(body) -> { ok, error?, rank? }
//
// The file lives in $DATA_DIR (default: storage/ at the repo root). Point
// DATA_DIR at a persistent disk in production. Writes are atomic (temp file +
// rename) and serialized, so a crash never leaves half a file behind.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkMessage, checkPseudo, checkScore } from './validate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_MESSAGES_PER_ROOM = 100;
const MAX_SCORES = 5000;
export const LEADERBOARD_SIZE = 10;
export const LEADERBOARDS = /** @type {const} */ (['score', 'time', 'doors']);

/**
 * @typedef {import('./text/data.ts').GuestbookEntry & { at: number }} StoredMessage
 * @typedef {import('./text/data.ts').ScoreEntry & { clicks: number, floorsVisited: number, at: number }} StoredScore
 * @typedef {{ version: 1, scores: StoredScore[], guestbooks: Record<string, StoredMessage[]> }} State
 */

/** @type {Record<string, (a: StoredScore, b: StoredScore) => number>} */
const ORDER = {
	score: (a, b) => b.score - a.score || a.timeMs - b.timeMs || a.at - b.at,
	time: (a, b) => a.timeMs - b.timeMs || b.score - a.score || a.at - b.at,
	doors: (a, b) => b.doors - a.doors || b.score - a.score || a.at - b.at
};

/** @returns {State} */
const empty = () => ({ version: 1, scores: [], guestbooks: {} });

/**
 * @param {{ dir?: string }} [options]
 */
export function createStore({ dir = process.env.DATA_DIR || path.join(ROOT, 'storage') } = {}) {
	const file = path.join(dir, 'store.json');
	const state = load(file);
	/** @type {Promise<void>} */
	let queue = Promise.resolve();
	let dirty = false;

	/** Queue one atomic write; several changes in a row share it. */
	function persist() {
		dirty = true;
		queue = queue.then(async () => {
			if (!dirty) return;
			dirty = false;
			const tmp = `${file}.${process.pid}.tmp`;
			try {
				await fsp.mkdir(dir, { recursive: true });
				await fsp.writeFile(tmp, JSON.stringify(state));
				await fsp.rename(tmp, file);
			} catch (err) {
				console.error('[store] write failed:', err);
			}
		});
		return queue;
	}

	return {
		file,

		/** @param {string} roomId @param {number} [limit] */
		getGuestbook(roomId, limit = 20) {
			return Promise.resolve((state.guestbooks[roomId] ?? []).slice(-limit));
		},

		/**
		 * @param {string} roomId
		 * @param {{ pseudo?: unknown, message?: unknown }} input
		 * @returns {Promise<{ ok: boolean, error?: string, entry?: StoredMessage }>}
		 */
		async addGuestbook(roomId, input) {
			const pseudo = checkPseudo(input?.pseudo);
			if (!pseudo.ok) return pseudo;
			const message = checkMessage(input?.message);
			if (!message.ok) return message;
			const entry = { pseudo: pseudo.value, message: message.value, at: Date.now() };
			const list = (state.guestbooks[roomId] ??= []);
			list.push(entry);
			if (list.length > MAX_MESSAGES_PER_ROOM) list.splice(0, list.length - MAX_MESSAGES_PER_ROOM);
			await persist();
			return { ok: true, entry };
		},

		/** @param {string} by */
		getLeaderboard(by) {
			const order = ORDER[by] ?? ORDER.score;
			const rows = (by === 'time' ? state.scores.filter((s) => s.timeMs > 0) : state.scores)
				.slice()
				.sort(order)
				.slice(0, LEADERBOARD_SIZE)
				.map(({ pseudo, score, timeMs, doors, foundArchive }) => ({
					pseudo,
					score,
					timeMs,
					doors,
					foundArchive
				}));
			return Promise.resolve(rows);
		},

		/**
		 * @param {unknown} body
		 * @returns {Promise<{ ok: boolean, error?: string, rank?: number }>}
		 */
		async addScore(body) {
			const checked = checkScore(body);
			if (!checked.ok) return checked;
			const entry = { ...checked.value, at: Date.now() };
			state.scores.push(entry);
			if (state.scores.length > MAX_SCORES) {
				// Drop the weakest runs, keeping the best of each leaderboard.
				const keep = new Set(
					LEADERBOARDS.flatMap((by) => state.scores.slice().sort(ORDER[by]).slice(0, MAX_SCORES / 3))
				);
				state.scores = state.scores.filter((s) => keep.has(s));
			}
			await persist();
			const rank = state.scores.filter((s) => ORDER.score(s, entry) < 0).length + 1;
			return { ok: true, rank };
		},

		/** Resolves once every queued write is on disk (tests, shutdown). */
		flush() {
			return queue;
		}
	};
}

/** @param {string} file @returns {State} */
function load(file) {
	try {
		const data = JSON.parse(fs.readFileSync(file, 'utf8'));
		return {
			version: 1,
			scores: Array.isArray(data.scores) ? data.scores : [],
			guestbooks: data.guestbooks && typeof data.guestbooks === 'object' ? data.guestbooks : {}
		};
	} catch (err) {
		if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT') {
			// Keep the unreadable file for inspection instead of overwriting it.
			const bad = `${file}.corrupt-${Date.now()}`;
			console.error(`[store] ${file} unreadable, moved to ${bad}:`, err);
			try {
				fs.renameSync(file, bad);
			} catch {
				/* ignore */
			}
		}
		return empty();
	}
}

/** The server's single store. */
export const store = createStore();
