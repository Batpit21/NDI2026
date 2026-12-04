// In-memory stand-in for P1's store (scores + guestbooks), so the terminal
// screens can be tried before the real one lands. Same interface as `Store`.
// TODO(P1): replace with the persistent store and delete this file.
import { clean } from './ansi.ts';
import type { GuestbookEntry, ScoreEntry } from './data.ts';

export interface Store {
	getGuestbook(roomId: string, limit?: number): Promise<GuestbookEntry[]>;
	addGuestbook(roomId: string, input: { pseudo?: unknown; message?: unknown }): Promise<{ ok: boolean; error?: string }>;
	/** top 10, by score | time | doors */
	getLeaderboard(by: string): Promise<ScoreEntry[]>;
}

const books = new Map<string, GuestbookEntry[]>();

export const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;

export const stubStore: Store = {
	getGuestbook(roomId, limit = 20) {
		return Promise.resolve((books.get(roomId) ?? []).slice(-limit));
	},
	addGuestbook(roomId, input) {
		const pseudo = clean(input.pseudo).trim();
		const message = clean(input.message).replace(/\s+/g, ' ').trim();
		if (!PSEUDO_RE.test(pseudo))
			return Promise.resolve({ ok: false, error: 'Pseudo : 3 à 16 caractères parmi A-Z a-z 0-9 _ -' });
		if (!message) return Promise.resolve({ ok: false, error: 'Message vide.' });
		if ([...message].length > 140)
			return Promise.resolve({ ok: false, error: 'Message trop long (140 caractères maximum).' });
		const list = books.get(roomId) ?? [];
		list.push({ pseudo, message, at: Date.now() });
		books.set(roomId, list.slice(-100));
		return Promise.resolve({ ok: true });
	},
	getLeaderboard() {
		return Promise.resolve([]); // the stub has no scores
	}
};
