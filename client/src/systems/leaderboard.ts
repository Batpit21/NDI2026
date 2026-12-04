// Pseudo (kept in localStorage), score submission and leaderboards (SPEC 5.3, 6).
import type { Run } from './state';

export const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;
const PSEUDO_KEY = 'museum.pseudo';

export function savedPseudo(): string {
	try {
		return localStorage.getItem(PSEUDO_KEY) ?? '';
	} catch {
		return '';
	}
}

export function savePseudo(pseudo: string): void {
	try {
		localStorage.setItem(PSEUDO_KEY, pseudo);
	} catch {
		// private mode: the pseudo is just asked again next time
	}
}

export interface ScoreEntry {
	pseudo: string;
	score: number;
	timeMs: number;
	doors: number;
	foundArchive: boolean;
}

export type Board = 'score' | 'time' | 'doors';

/** POST /api/scores. Returns the rank, or null if the server refused it. */
export async function postScore(run: Run): Promise<number | null> {
	try {
		const res = await fetch('/api/scores', {
			method: 'POST',
			headers: { 'content-type': 'application/json', accept: 'application/json' },
			body: JSON.stringify({
				pseudo: run.pseudo,
				score: Math.round(run.score),
				timeMs: Math.round(run.elapsedMs),
				doors: run.doors,
				clicks: run.clicks,
				floorsVisited: [...run.floorsVisited],
				foundArchive: run.foundArchive
			})
		});
		if (!res.ok) return null;
		const body = (await res.json()) as { rank?: number };
		return body.rank ?? null;
	} catch {
		return null;
	}
}

export async function getLeaderboard(by: Board): Promise<ScoreEntry[]> {
	try {
		const res = await fetch(`/api/leaderboard?by=${by}`, { headers: { accept: 'application/json' } });
		if (!res.ok) return [];
		return ((await res.json()) as { entries: ScoreEntry[] }).entries;
	} catch {
		return [];
	}
}
