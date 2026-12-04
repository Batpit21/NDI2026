// Entry point for terminal clients: picks the screen for a request and
// returns a text/plain web Response, or null to let the server go on
// (static files, /api). Framework-free: server/index.js adapts it to Express.
import { makeCtx } from './layout.ts';
import { loadMuseum, getRoom, type Store } from './data.ts';
import { renderHome, homeStream } from './home.ts';
import { renderFloors, renderFloor } from './floors.ts';
import { renderRoom, renderLocked } from './room.ts';
import { canEnter, checkKey } from './pass.ts';
import { renderMap } from './map.ts';
import { renderHelp, renderLeaderboard, renderShark, renderGuestbookResult, renderNotFound } from './misc.ts';
import { MOVE_RE, parseTrail } from './maze.ts';

/** SPEC 5.3 terminal detection. */
export function isTerminal({ userAgent: ua = '', accept = '' }: { userAgent?: string; accept?: string }, url: URL): boolean {
	return /^(curl|wget|httpie|xh)\//i.test(ua) || !accept.includes('text/html') || url.searchParams.get('format') === 'text';
}

/** Colours are on unless ?no_colors, ?no_color or ?nocolor (any value but 0). */
export function wantsColor(url: URL): boolean {
	return !['no_colors', 'no_color', 'nocolor'].some((k) => url.searchParams.has(k) && url.searchParams.get(k) !== '0');
}

const TEXT_HEADERS = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' };
const STREAM_HEADERS = { ...TEXT_HEADERS, 'x-accel-buffering': 'no' };

const text = (body: string, status = 200) => new Response(body, { status, headers: TEXT_HEADERS });

export async function handleTerminal({
	method,
	url,
	form = {},
	store
}: {
	method: string;
	url: URL;
	/** the already parsed POST body (urlencoded or JSON) */
	form?: { pseudo?: unknown; message?: unknown; from?: unknown; key?: unknown };
	store: Store;
}): Promise<Response | null> {
	const path = url.pathname.replace(/\/+$/, '') || '/';
	if (path.startsWith('/api')) return null;

	const museum = loadMuseum();
	const ctx = makeCtx({ base: url.origin, color: wantsColor(url), museum });
	let m: RegExpMatchArray | null;

	if (method === 'POST' && (m = path.match(/^\/etage\/(-?\d+|x)\/salle\/(\d+)\/livre-dor$/))) {
		const room = getRoom(museum, m[1], m[2]);
		if (!room) return text(renderNotFound(ctx, path), 404);
		const res = await store.addGuestbook(room.id, { pseudo: form.pseudo, message: form.message });
		const guestbook = await store.getGuestbook(room.id, 20);
		return text(renderGuestbookResult(ctx, room, { ...res, guestbook }), res.ok ? 201 : 400);
	}
	// Rooms take their key as query fields (curl -G -d) or as a POST body (curl -d).
	const roomMatch = path.match(/^\/etage\/(-?\d+|x)\/salle\/(\d+)(?:\/([^/]+))?$/);
	if (method !== 'GET' && method !== 'HEAD' && !(method === 'POST' && roomMatch)) return null;

	if (path === '/') {
		// Static by default; the animation only on request (?anim), with colours.
		if (ctx.color && method === 'GET' && url.searchParams.has('anim'))
			return new Response(homeStream(ctx), { headers: STREAM_HEADERS });
		return text(renderHome(ctx));
	}
	if (path === '/aide') return text(renderHelp(ctx));
	if (path === '/etages') return text(renderFloors(ctx));
	if (path === '/carte') return text(renderMap(ctx));
	if (path === '/requin') return text(renderShark(ctx));
	if (path === '/classement') {
		const q = url.searchParams.get('by') ?? '';
		const by = ['score', 'time', 'doors'].includes(q) ? q : 'score';
		return text(renderLeaderboard(ctx, await store.getLeaderboard(by), by));
	}
	if ((m = path.match(/^\/etage\/(-?\d+|x)$/))) {
		const out = renderFloor(ctx, m[1]);
		return out ? text(out) : text(renderNotFound(ctx, path), 404);
	}
	if ((m = roomMatch)) {
		const room = getRoom(museum, m[1], m[2]);
		const moves = (m[3] ?? '').toLowerCase();
		if (!room || (moves && !MOVE_RE.test(moves))) return text(renderNotFound(ctx, path), 404);
		const field = (k: 'from' | 'key') => url.searchParams.get(k) ?? (typeof form[k] === 'string' ? form[k] : null);
		const { from, via } = parseTrail(field('from'));
		const key = field('key');
		if (!canEnter(room.id, from, via, key)) return text(renderLocked(ctx, room), 403);
		// In an open room a wrong key is simply ignored (you start at the entrance).
		const valid = checkKey(room.id, from, via, key);
		const guestbook = await store.getGuestbook(room.id, 3);
		return text(
			renderRoom(ctx, room, {
				moves,
				from: valid ? from : null,
				via: valid ? via : [],
				key: valid ? key : null,
				guestbook
			})
		);
	}
	// Let static files (bundles, images…) through; everything else is a text 404.
	if (/\.[a-z0-9]+$/i.test(path)) return null;
	return text(renderNotFound(ctx, path), 404);
}
