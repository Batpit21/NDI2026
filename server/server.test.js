// npm test: the store on its own, then the real server (prod mode) over HTTP.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { isOffensive, checkScore } from './validate.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ndi-store-'));

test('word filter', () => {
	assert.ok(isOffensive('quel CONNARD'));
	assert.ok(isOffensive('espèce de con !'));
	assert.ok(isOffensive('#FuckAI'));
	assert.ok(!isOffensive('un conte du futur'));
	assert.ok(!isOffensive('Bravo pour le musée'));
});

test('score validation', () => {
	assert.equal(checkScore({ pseudo: 'ab', score: 1, timeMs: 1, doors: 0 }).ok, false);
	assert.equal(checkScore({ pseudo: 'jury', score: 1.5, timeMs: 1, doors: 0 }).ok, false);
	const r = checkScore({ pseudo: 'jury', score: '120', timeMs: 60000, doors: 3, floorsVisited: [0, 1, 1] });
	assert.ok(r.ok);
	assert.equal(r.ok && r.value.floorsVisited, 2);
	assert.equal(r.ok && r.value.foundArchive, false);
});

test('store: guestbook is cleaned, capped and persisted', async () => {
	const dir = tmp();
	const s = createStore({ dir });
	assert.equal((await s.addGuestbook('1:2', { pseudo: 'x', message: 'hi' })).ok, false);
	assert.equal((await s.addGuestbook('1:2', { pseudo: 'jury', message: 'a'.repeat(141) })).ok, false);
	const r = await s.addGuestbook('1:2', { pseudo: 'jury', message: 'bra\x1b[31mvo\u0007  !' });
	assert.ok(r.ok);
	assert.equal(r.entry?.message, 'bra[31mvo !');
	await s.flush();
	const again = createStore({ dir });
	assert.deepEqual(
		(await again.getGuestbook('1:2')).map((e) => e.message),
		['bra[31mvo !']
	);
});

test('store: leaderboards', async () => {
	const s = createStore({ dir: tmp() });
	await s.addScore({ pseudo: 'alice', score: 100, timeMs: 300000, doors: 5 });
	await s.addScore({ pseudo: 'bob', score: 300, timeMs: 200000, doors: 2, foundArchive: true });
	const r = await s.addScore({ pseudo: 'carol', score: 200, timeMs: 100000, doors: 9 });
	assert.equal(r.rank, 2);
	assert.deepEqual((await s.getLeaderboard('score')).map((e) => e.pseudo), ['bob', 'carol', 'alice']);
	assert.deepEqual((await s.getLeaderboard('time')).map((e) => e.pseudo), ['carol', 'bob', 'alice']);
	assert.deepEqual((await s.getLeaderboard('doors')).map((e) => e.pseudo), ['carol', 'alice', 'bob']);
	assert.deepEqual(Object.keys((await s.getLeaderboard('score'))[0]).sort(), [
		'doors', 'foundArchive', 'pseudo', 'score', 'timeMs'
	]);
});

// --- HTTP ---------------------------------------------------------------

const PORT = 3900 + Math.floor(Math.random() * 90);
const base = `http://127.0.0.1:${PORT}`;
/** @type {import('node:child_process').ChildProcess} */
let server;

before(async () => {
	server = spawn(process.execPath, [path.join(here, 'index.js'), '--prod'], {
		env: { ...process.env, PORT: String(PORT), DATA_DIR: tmp() },
		stdio: ['ignore', 'pipe', 'inherit']
	});
	for (let i = 0; i < 50; i++) {
		try {
			if ((await fetch(`${base}/api/health`)).ok) return;
		} catch {
			/* not up yet */
		}
		await new Promise((r) => setTimeout(r, 100));
	}
	throw new Error('server did not start');
});

after(() => server?.kill());

const browser = { 'user-agent': 'Mozilla/5.0', accept: 'text/html' };
const json = { 'content-type': 'application/json', accept: 'application/json' };

test('headers on every response (A2)', async () => {
	for (const [url, headers] of [[`${base}/`, browser], [`${base}/`, { 'user-agent': 'curl/8' }], [`${base}/api/museum`, {}]]) {
		const r = await fetch(url, { headers });
		assert.equal(r.headers.get('x-memoire'), 'fragmentee');
		assert.equal(r.headers.get('x-etages'), '4,3,2,1,0,-1');
		assert.match(r.headers.get('vary') ?? '', /User-Agent/);
	}
});

test('curl gets text, a browser gets HTML', async () => {
	const t = await fetch(`${base}/`, { headers: { 'user-agent': 'curl/8.5.0', accept: '*/*' } });
	assert.match(t.headers.get('content-type') ?? '', /text\/plain/);
	const h = await fetch(`${base}/`, { headers: browser });
	assert.match(h.headers.get('content-type') ?? '', /text\/html/);
});

test('GET /api/museum hides hidden floors', async () => {
	const m = await (await fetch(`${base}/api/museum`)).json();
	assert.equal(typeof m.title, 'string');
	assert.equal(typeof m.countdownSeconds, 'number');
	assert.ok(m.floors.length > 0);
	assert.ok(m.floors.every((/** @type {any} */ f) => f.id !== -1));
});

test('GET /api/rooms', async () => {
	const r = await (await fetch(`${base}/api/rooms/1/2`)).json();
	assert.equal(r.id, '1:2');
	assert.ok(Array.isArray(r.grid));
	assert.equal((await fetch(`${base}/api/rooms/-1/1`)).status, 200);
	assert.equal((await fetch(`${base}/api/rooms/9/9`)).status, 404);
	assert.equal((await fetch(`${base}/api/nope`)).status, 404);
});

test('guestbook: curl -d appears in the API (done criterion)', async () => {
	const post = await fetch(`${base}/etage/1/salle/2/livre-dor`, {
		method: 'POST',
		headers: { 'user-agent': 'curl/8.5.0', 'content-type': 'application/x-www-form-urlencoded' },
		body: 'pseudo=jury&message=bravo'
	});
	assert.equal(post.status, 201);
	const api = await fetch(`${base}/api/rooms/1/2/guestbook`, {
		method: 'POST',
		headers: json,
		body: JSON.stringify({ pseudo: 'web', message: 'depuis le jeu' })
	});
	assert.equal(api.status, 201);
	const bad = await fetch(`${base}/api/rooms/1/2/guestbook`, {
		method: 'POST',
		headers: json,
		body: JSON.stringify({ pseudo: 'web', message: 'merde' })
	});
	assert.equal(bad.status, 400);
	const { entries } = await (await fetch(`${base}/api/rooms/1/2/guestbook`)).json();
	assert.deepEqual(
		entries.map((/** @type {any} */ e) => [e.pseudo, e.message]),
		[['jury', 'bravo'], ['web', 'depuis le jeu']]
	);
});

test('scores and leaderboard', async () => {
	const ok = await fetch(`${base}/api/scores`, {
		method: 'POST',
		headers: json,
		body: JSON.stringify({ pseudo: 'jury', score: 420, timeMs: 123456, doors: 7, clicks: 99, floorsVisited: 3, foundArchive: true })
	});
	assert.equal(ok.status, 201);
	assert.equal((await ok.json()).rank, 1);
	const bad = await fetch(`${base}/api/scores`, { method: 'POST', headers: json, body: '{"pseudo":"jury"}' });
	assert.equal(bad.status, 400);
	const broken = await fetch(`${base}/api/scores`, { method: 'POST', headers: json, body: '{oops' });
	assert.equal(broken.status, 400);
	assert.equal((await broken.json()).ok, false);
	const lb = await (await fetch(`${base}/api/leaderboard?by=time`)).json();
	assert.equal(lb.by, 'time');
	assert.equal(lb.entries[0].pseudo, 'jury');
	assert.equal(lb.entries[0].foundArchive, true);
});

test('responses are fast (< 1 s)', async () => {
	for (const p of ['/', '/etages', '/etage/1/salle/2', '/carte', '/classement', '/api/museum']) {
		const t = Date.now();
		await fetch(base + p, { headers: { 'user-agent': 'curl/8' } });
		assert.ok(Date.now() - t < 1000, p);
	}
});
