// Input checks for everything visitors can send (SPEC 5.3): pseudo, guestbook
// message, score. Control characters (\x1b first) are stripped before anything
// is stored, so nobody can inject ANSI codes into the jury's terminal.
import { clean } from './text/ansi.js';

export const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;
export const MESSAGE_MAX = 140;

// Word filter. Text is lowercased and stripped of accents first.
// STEMS match anywhere in a word; WORDS only match as a whole word, because
// they are short enough to appear inside harmless words ("con" in "conte").
const STEMS = [
	'fuck', 'shit', 'bitch', 'asshole', 'cunt', 'nigg', 'faggot', 'retard',
	'connard', 'connasse', 'salope', 'encule', 'putain', 'batard', 'nique', 'niquer',
	'pedale', 'tapette', 'bougnoul', 'youpin'
];
const WORDS = [
	'con', 'cons', 'conne', 'pute', 'putes', 'merde', 'bite', 'cul', 'pd', 'fdp', 'ntm',
	'tg', 'nazi', 'nazis', 'hitler', 'dick', 'cock', 'pussy', 'whore', 'slut'
];
const WORD_RE = new RegExp(`(?:^|[^a-z0-9])(?:${WORDS.join('|')})(?=$|[^a-z0-9])`);

/** @param {string} s */
function fold(s) {
	return s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/0/g, 'o')
		.replace(/1/g, 'i')
		.replace(/3/g, 'e')
		.replace(/4|@/g, 'a')
		.replace(/5|\$/g, 's');
}

/** True when the text contains a filtered word. @param {string} s */
export function isOffensive(s) {
	const f = fold(s);
	return STEMS.some((w) => f.includes(w)) || WORD_RE.test(f);
}

/**
 * @param {unknown} v
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function checkPseudo(v) {
	const pseudo = clean(typeof v === 'string' ? v : '').trim();
	if (!PSEUDO_RE.test(pseudo))
		return { ok: false, error: 'Pseudo : 3 à 16 caractères parmi A-Z a-z 0-9 _ -' };
	if (isOffensive(pseudo)) return { ok: false, error: 'Pseudo refusé.' };
	return { ok: true, value: pseudo };
}

/**
 * @param {unknown} v
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function checkMessage(v) {
	const message = clean(typeof v === 'string' ? v : '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!message) return { ok: false, error: 'Message vide.' };
	if ([...message].length > MESSAGE_MAX)
		return { ok: false, error: `Message trop long (${MESSAGE_MAX} caractères maximum).` };
	if (isOffensive(message)) return { ok: false, error: 'Message refusé par le filtre de mots.' };
	return { ok: true, value: message };
}

/**
 * Integer in [min, max], or null. Accepts numeric strings (form posts).
 * @param {unknown} v @param {number} min @param {number} max
 */
function int(v, min, max) {
	const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
	return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** @param {unknown} v */
function bool(v) {
	return v === true || v === 'true' || v === 1 || v === '1' || v === 'on';
}

/**
 * Body of POST /api/scores:
 * { pseudo, score, timeMs, doors, clicks, floorsVisited, foundArchive }.
 * floorsVisited may be a count or the list of floor ids.
 * @param {any} body
 * @returns {{ ok: true, value: import('./text/data.js').ScoreEntry & { clicks: number, floorsVisited: number } } | { ok: false, error: string }}
 */
export function checkScore(body) {
	if (!body || typeof body !== 'object') return { ok: false, error: 'Corps JSON attendu.' };
	const pseudo = checkPseudo(body.pseudo);
	if (!pseudo.ok) return pseudo;
	const score = int(body.score, -100_000, 1_000_000);
	if (score === null) return { ok: false, error: 'score : entier attendu.' };
	const timeMs = int(body.timeMs, 0, 24 * 3600 * 1000);
	if (timeMs === null) return { ok: false, error: 'timeMs : entier positif attendu.' };
	const doors = int(body.doors, 0, 100_000);
	if (doors === null) return { ok: false, error: 'doors : entier positif attendu.' };
	const clicks = body.clicks == null ? 0 : int(body.clicks, 0, 10_000_000);
	if (clicks === null) return { ok: false, error: 'clicks : entier positif attendu.' };
	const fv = Array.isArray(body.floorsVisited)
		? new Set(body.floorsVisited.map(String)).size
		: body.floorsVisited == null
			? 0
			: int(body.floorsVisited, 0, 100);
	if (fv === null) return { ok: false, error: 'floorsVisited : nombre ou liste attendu.' };
	return {
		ok: true,
		value: {
			pseudo: pseudo.value,
			score,
			timeMs,
			doors,
			clicks,
			floorsVisited: Math.min(fv, 100),
			foundArchive: bool(body.foundArchive)
		}
	};
}
