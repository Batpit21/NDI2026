// Entry point for terminal clients: picks the screen for a request and
// returns a text/plain web Response, or null to let the server go on
// (static files, /api). Framework-free: server/index.js adapts it to Express.
import { makeCtx, type Ctx } from './layout.ts';
import { loadMuseum, getRoom } from './data.ts';
import { renderHome, homeStream } from './home.ts';
import { renderFloors, renderFloor } from './floors.ts';
import { renderRoom } from './room.ts';
import { renderMap } from './map.ts';
import { renderHelp, renderLeaderboard, renderShark, renderGuestbookResult, renderNotFound } from './misc.ts';
import { renderIntro } from './intro.ts';
import { MOVE_RE, parseTrail } from './maze.ts';
import { stubStore, type Store } from './store-stub.ts';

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
	store = stubStore
}: {
	method: string;
	url: URL;
	/** the already parsed POST body (urlencoded or JSON) */
	form?: { pseudo?: unknown; message?: unknown };
	store?: Store;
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
	if (method !== 'GET' && method !== 'HEAD') return null;

	if (path === '/') {
		if (!ctx.color || method === 'HEAD') return text(renderHome(ctx));
		return new Response(homeStream(ctx), { headers: STREAM_HEADERS });
	}
	if (path === '/aide') return text(renderHelp(ctx));
	if (path === '/etages') return text(renderFloors(ctx));
	if (path === '/carte') return text(renderMap(ctx));
	if (path === '/requin') return text(renderShark(ctx));
	if (path === '/intro') return introStream(ctx);
	if (path === '/classement') {
		const q = url.searchParams.get('by') ?? '';
		const by = ['score', 'time', 'doors'].includes(q) ? q : 'score';
		return text(renderLeaderboard(ctx, await store.getLeaderboard(by), by));
	}
	if ((m = path.match(/^\/etage\/(-?\d+|x)$/))) {
		const out = renderFloor(ctx, m[1]);
		return out ? text(out) : text(renderNotFound(ctx, path), 404);
	}
	if ((m = path.match(/^\/etage\/(-?\d+|x)\/salle\/(\d+)(?:\/([^/]+))?$/))) {
		const room = getRoom(museum, m[1], m[2]);
		const moves = (m[3] ?? '').toLowerCase();
		if (!room || (moves && !MOVE_RE.test(moves))) return text(renderNotFound(ctx, path), 404);
		const guestbook = await store.getGuestbook(room.id, 3);
		return text(renderRoom(ctx, room, { moves, ...parseTrail(url.searchParams.get('from')), guestbook }));
	}
	// Let static files (bundles, images…) through; everything else is a text 404.
	if (/\.[a-z0-9]+$/i.test(path)) return null;
	return text(renderNotFound(ctx, path), 404);
}

/** Streams the intro frames over 8 seconds, then closes. */
function introStream(ctx: Ctx): Response {
	const { frames, delayMs, clear } = renderIntro(ctx);
	const enc = new TextEncoder();
	let timer: ReturnType<typeof setTimeout> | undefined;
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			let i = 0;
			const push = () => {
				controller.enqueue(enc.encode(clear + frames[i] + '\n'));
				i++;
				if (i < frames.length) timer = setTimeout(push, delayMs);
				else controller.close();
			};
			push();
		},
		cancel() {
			clearTimeout(timer);
		}
	});
	return new Response(stream, { headers: STREAM_HEADERS });
}
