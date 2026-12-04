// Minimal Express server (SPEC 4): terminals get the text screens, browsers get
// the game (Parcel/Vite build in dist/) or the visit pages. P1 owns this file
// and the /api routes; P2 wired it up so the terminal side can be tried.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { isTerminal, handleTerminal } from './text/terminal.js';
import { MOVE_RE } from './text/maze.js';
import { store } from './views/load.js';
import { loadMuseum, getRoom, roomPath } from './text/data.js';
import {
	renderFloorsPage,
	renderFloorPage,
	renderRoomPage,
	renderMapPage,
	renderLeaderboardPage,
	renderSharkPage,
	renderHelpPage,
	renderNotFoundPage
} from './views/pages.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(here, '../dist');
const PORT = Number(process.env.PORT ?? 3000);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Every response, HTML or text (SPEC 5.3, anomaly A2).
app.use((_req, res, next) => {
	res.set({ Vary: 'User-Agent, Accept', 'X-Memoire': 'fragmentee', 'X-Etages': '4,3,2,1,0,-1' });
	next();
});
app.use(express.urlencoded({ extended: false, limit: '4kb' }), express.json({ limit: '4kb' }));

/** @param {express.Request} req */
const origin = (req) => `${req.protocol}://${req.get('host')}`;
/** @param {express.Request} req */
const fullUrl = (req) => new URL(req.originalUrl, origin(req));

/** Sends a web Response (from server/text) through Express, streaming if needed. */
async function send(/** @type {Response} */ r, /** @type {express.Response} */ res) {
	res.status(r.status);
	r.headers.forEach((v, k) => res.set(k, v));
	if (!r.body) return res.end();
	res.flushHeaders();
	Readable.fromWeb(/** @type {any} */ (r.body)).pipe(res);
}

// Terminals: curl, wget, httpie, xh, or no text/html in Accept, or ?format=text.
app.use(async (req, res, next) => {
	const url = fullUrl(req);
	if (!isTerminal({ userAgent: req.get('user-agent'), accept: req.get('accept') }, url)) return next();
	const r = await handleTerminal({ method: req.method, url, form: req.body ?? {}, store });
	if (r) await send(r, res);
	else next();
});

// Visit pages (browsers).
app.get('/visite.css', (_req, res) => res.sendFile(path.join(here, 'views/visite.css')));
app.get('/intro', (_req, res) => res.redirect(302, '/'));
app.get('/aide', (req, res) => res.send(renderHelpPage(origin(req))));
app.get('/etages', (req, res) => res.send(renderFloorsPage(origin(req))));
app.get('/carte', (req, res) => res.send(renderMapPage(origin(req))));
app.get('/requin', (req, res) => res.send(renderSharkPage(origin(req))));
app.get('/classement', async (req, res) => {
	res.send(await renderLeaderboardPage(origin(req), String(req.query.by ?? 'score')));
});
app.get('/etage/:f', (req, res, next) => {
	const out = renderFloorPage(origin(req), req.params.f);
	if (out) res.send(out);
	else next();
});
app.get('/etage/:f/salle/:n{/:moves}', async (req, res, next) => {
	const moves = (req.params.moves ?? '').toLowerCase();
	if (moves && !MOVE_RE.test(moves)) return next();
	const q = (/** @type {string} */ k) => (typeof req.query[k] === 'string' ? req.query[k] : null);
	const out = await renderRoomPage(origin(req), req.params.f, req.params.n, moves, q('from'), q('livre'));
	if (out) res.send(out);
	else next();
});
app.post('/etage/:f/salle/:n/livre-dor', async (req, res, next) => {
	const room = getRoom(loadMuseum(), req.params.f, req.params.n);
	if (!room) return next();
	const body = req.body ?? {};
	const r = await store.addGuestbook(room.id, { pseudo: body.pseudo, message: body.message });
	const q = r.ok ? 'merci' : encodeURIComponent(r.error ?? 'refusé');
	res.redirect(303, `${roomPath(room.id)}?livre=${q}#livre-dor`);
});

// TODO(P1): /api routes (SPEC 5.3).

// The game: whatever the front-end build put in dist/.
app.use(express.static(DIST));
app.get('/', (req, res) => {
	if (fs.existsSync(path.join(DIST, 'index.html'))) return res.sendFile(path.join(DIST, 'index.html'));
	res.type('html').send('<p>Le jeu n’est pas encore construit : <code>npm run build</code>. En attendant : <a href="/etages">la visite</a>.</p>');
});

app.use((req, res) => res.status(404).send(renderNotFoundPage(origin(req), req.path)));

app.listen(PORT, () => console.log(`Musée sur http://localhost:${PORT}  (curl -sL localhost:${PORT})`));
