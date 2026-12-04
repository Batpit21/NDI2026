// In-memory stand-in for P1's store (scores + guestbooks), so the terminal
// screens can be tried before the real one lands. Same interface:
//   getGuestbook(roomId, limit) -> [{ pseudo, message, at }]
//   addGuestbook(roomId, { pseudo, message }) -> { ok, error? }
//   getLeaderboard(by) -> top 10 [{ pseudo, score, timeMs, doors, foundArchive }]
// TODO(P1): replace with the persistent store and delete this file.
import { clean } from './ansi.js';

/** @type {Map<string, Array<{pseudo: string, message: string, at: number}>>} */
const books = new Map();

export const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;

export const stubStore = {
	/**
	 * @param {string} roomId
	 * @returns {Promise<import('./data.js').GuestbookEntry[]>}
	 */
	getGuestbook(roomId, limit = 20) {
		return Promise.resolve((books.get(roomId) ?? []).slice(-limit));
	},
	/**
	 * @param {string} roomId
	 * @param {{ pseudo: string | File | null | undefined, message: string | File | null | undefined }} input
	 * @returns {Promise<{ ok: boolean, error?: string }>}
	 */
	addGuestbook(roomId, input) {
		const pseudo = clean(input.pseudo).trim();
		const message = clean(input.message).replace(/\s+/g, ' ').trim();
		if (!PSEUDO_RE.test(pseudo))
			return Promise.resolve({
				ok: false,
				error: 'Pseudo : 3 à 16 caractères parmi A-Z a-z 0-9 _ -'
			});
		if (!message) return Promise.resolve({ ok: false, error: 'Message vide.' });
		if ([...message].length > 140)
			return Promise.resolve({ ok: false, error: 'Message trop long (140 caractères maximum).' });
		const list = books.get(roomId) ?? [];
		list.push({ pseudo, message, at: Date.now() });
		books.set(roomId, list.slice(-100));
		return Promise.resolve({ ok: true });
	},
	/**
	 * @param {string} by
	 * @returns {Promise<Array<{ pseudo: string, score: number, timeMs: number, doors: number, foundArchive: boolean }>>}
	 */
	getLeaderboard(by) {
		void by; // the stub has no scores
		return Promise.resolve([]);
	}
};
