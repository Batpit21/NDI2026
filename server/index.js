// Minimal Express server (SPEC 4): terminals get the text screens, browsers get
// the game (Excalibur, built by Vite into client/dist/) or the visit pages. P1 owns this file
// and the /api routes; P2 wired it up so the terminal side can be tried.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { isTerminal, handleTerminal } from './text/terminal.ts';
import { store } from './store.js';
import { createApi } from './api.js';
import { rateLimit } from './rate-limit.js';
import { loadMuseum, getRoom, roomPath } from './text/data.ts';
import {
	renderFloorsPage,
	renderFloorPage,
	renderRoomPage,
	renderMapPage,
	renderLeaderboardPage,
	renderSharkPage,
	renderHelpPage,
	renderNotFoundPage
} from './views/pages.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const DIST = path.join(ROOT, 'client/dist');
const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const PORT = Number(process.env.PORT ?? 3000);

const app = express();
app.disable('x-powered-by');
// One proxy in front (Caddy): trust only its X-Forwarded-For hop, so a client
// cannot fake its IP to dodge the rate limit.
app.set('trust proxy', 1);

// Every response, HTML or text (SPEC 5.3, anomaly A2).
app.use((_req, res, next) => {
	res.set({ Vary: 'User-Agent, Accept', 'X-Memoire': 'fragmentee', 'X-Etages': '4,3,2,1,0,-1' });
	next();
});
app.use(express.urlencoded({ extended: false, limit: '4kb' }), express.json({ limit: '4kb' }));

// Guestbook and score POSTs, from the game, the visit pages or curl -d.
const postLimit = rateLimit({ max: 20, windowMs: 60_000 });
app.use((req, res, next) => (req.method === 'POST' ? postLimit(req, res, next) : next()));

// Dev only: Vite's own paths (/@vite/client, /src/*.ts, deps) go before the
// terminal check, because browsers fetch scripts with Accept: */*, which
// isTerminal would treat as curl. appType 'custom': Vite serves no HTML itself.
const vite = isProd
	? null
	: await (await import('vite')).createServer({
			configFile: path.join(ROOT, 'vite.config.js'),
			root: path.join(ROOT, 'client'),
			server: { middlewareMode: true },
			appType: 'custom'
		});
if (vite) app.use(vite.middlewares);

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
	const body = Readable.fromWeb(/** @type {any} */ (r.body));
	// Long streams (the home door glows until Ctrl-C): stop when the client leaves.
	res.on('close', () => body.destroy());
	body.pipe(res);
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
app.get('/etage/:f/salle/:n', async (req, res, next) => {
	const livre = typeof req.query.livre === 'string' ? req.query.livre : null;
	const out = await renderRoomPage(origin(req), req.params.f, req.params.n, livre);
	if (out) res.send(out);
	else next();
});
// zqsd moves are for curl only: a browser lands on the room itself.
app.get('/etage/:f/salle/:n/:moves', (req, res, next) => {
	if (!/^[zqsd]+$/i.test(req.params.moves)) return next();
	res.redirect(302, `/etage/${req.params.f}/salle/${req.params.n}`);
});
app.post('/etage/:f/salle/:n/livre-dor', async (req, res, next) => {
	const room = getRoom(loadMuseum(), req.params.f, req.params.n);
	if (!room) return next();
	const body = req.body ?? {};
	const r = await store.addGuestbook(room.id, { pseudo: body.pseudo, message: body.message });
	const q = r.ok ? 'merci' : encodeURIComponent(r.error ?? 'refusé');
	res.redirect(303, `${roomPath(room.id)}?livre=${q}#livre-dor`);
});

// JSON API (SPEC 5.3), see server/api.js.
app.use('/api', createApi({ store }));

// The game (Excalibur). Dev (npm run dev): Vite runs inside Express (hot reload,
// TypeScript). Prod (npm start): the Vite build in client/dist/.
if (isProd) {
	app.use(express.static(DIST, { index: false }));
	app.get('/', (_req, res) => {
		if (fs.existsSync(path.join(DIST, 'index.html'))) return res.sendFile(path.join(DIST, 'index.html'));
		res.type('html').send('<p>Le jeu n’est pas encore construit : <code>npm run build</code>. En attendant : <a href="/etages">la visite</a>.</p>');
	});
} else if (vite) {
	/** Serves an HTML file of client/ through Vite. */
	const page = (/** @type {string} */ file) => async (/** @type {express.Request} */ req, /** @type {express.Response} */ res, /** @type {express.NextFunction} */ next) => {
		try {
			const html = fs.readFileSync(path.join(ROOT, 'client', file), 'utf8');
			res.type('html').send(await vite.transformIndexHtml(req.originalUrl, html));
		} catch (err) {
			next(err);
		}
	};
	app.get('/', page('index.html'));
	// Dev-only test pages.
	app.get('/test/mascot', page('mascot-test.html'));
	app.get('/test/mascot-events', page('mascot-events-test.html'));
	app.get('/test/mascot-animation', page('mascot-test-animation.html'));
}

app.use((req, res) => res.status(404).send(renderNotFoundPage(origin(req), req.path)));

// Errors: bad JSON or form bodies (400), oversized bodies (413), bugs (500).
// JSON for /api and terminals, a short page for browsers. Never a stack trace.
app.use(
	/** @type {express.ErrorRequestHandler} */ (err, req, res, _next) => {
		const status = Number(err?.status ?? err?.statusCode) || 500;
		if (status >= 500) console.error(err);
		const msg = status === 413 ? 'Requête trop grosse.' : status < 500 ? 'Requête invalide.' : 'Erreur du serveur.';
		if (res.headersSent) return res.end();
		res.status(status);
		if (req.path.startsWith('/api')) return res.json({ ok: false, error: msg });
		if (isTerminal({ userAgent: req.get('user-agent'), accept: req.get('accept') }, fullUrl(req)))
			return res.type('text/plain; charset=utf-8').send(msg + '\n');
		res.type('html').send(`<p>${msg}</p>`);
	}
);

app.listen(PORT, () =>
	console.log(`Musée (${isProd ? 'prod' : 'dev'}) sur http://localhost:${PORT}  (curl -sL localhost:${PORT})`)
);
