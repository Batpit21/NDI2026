// JSON API for the web client (SPEC 5.3). Mounted at /api by server/index.js.
import express from 'express';
import { loadMuseum, getRoom, visibleFloors } from './text/data.ts';
import { LEADERBOARDS } from './store.js';

/**
 * @param {{ store: ReturnType<typeof import('./store.js').createStore> }} deps
 */
export function createApi({ store }) {
	const api = express.Router();

	api.get('/health', (_req, res) => {
		res.json({ ok: true, uptimeS: Math.round(process.uptime()) });
	});

	// Title, countdown, floors without the hidden ones, and the secret door
	// sequences (the game needs them; they are in the README anyway).
	api.get('/museum', (_req, res) => {
		const m = loadMuseum();
		res.json({
			version: m.version,
			title: m.title,
			countdownSeconds: m.countdownSeconds,
			floors: visibleFloors(m).map(({ id, label, palette, music, rooms }) => ({
				id,
				label,
				palette,
				music,
				rooms
			})),
			sequences: m.sequences ?? []
		});
	});

	// One room. Also works for -1:* and x:67: a secret, not a security boundary.
	api.get('/rooms/:floor/:n', (req, res) => {
		const room = getRoom(loadMuseum(), req.params.floor, req.params.n);
		if (!room) return res.status(404).json({ error: 'Salle inconnue.' });
		res.json(room);
	});

	api.get('/rooms/:floor/:n/guestbook', async (req, res) => {
		const room = getRoom(loadMuseum(), req.params.floor, req.params.n);
		if (!room) return res.status(404).json({ error: 'Salle inconnue.' });
		res.json({ roomId: room.id, entries: await store.getGuestbook(room.id, 20) });
	});

	api.post('/rooms/:floor/:n/guestbook', async (req, res) => {
		const room = getRoom(loadMuseum(), req.params.floor, req.params.n);
		if (!room) return res.status(404).json({ error: 'Salle inconnue.' });
		const body = req.body ?? {};
		const r = await store.addGuestbook(room.id, { pseudo: body.pseudo, message: body.message });
		if (!r.ok) return res.status(400).json({ ok: false, error: r.error });
		res.status(201).json({ ok: true, entry: r.entry });
	});

	api.get('/leaderboard', async (req, res) => {
		const q = String(req.query.by ?? 'score');
		const by = /** @type {readonly string[]} */ (LEADERBOARDS).includes(q) ? q : 'score';
		res.json({ by, entries: await store.getLeaderboard(by) });
	});

	api.post('/scores', async (req, res) => {
		const r = await store.addScore(req.body);
		if (!r.ok) return res.status(400).json({ ok: false, error: r.error });
		res.status(201).json({ ok: true, rank: r.rank });
	});

	api.use((_req, res) => {
		res.status(404).json({ error: 'Route inconnue.' });
	});

	return api;
}
