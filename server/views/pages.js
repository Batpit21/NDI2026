// HTML visit pages (SPEC 5.3, "Le navigateur reçoit"): the museum without the
// game, from the same museum.json as the game and the terminal.
import { html, raw, page } from './html.js';
import {
	floorsPage,
	floorPage,
	roomPage,
	mapPage,
	leaderboardPage,
	sharkPage
} from './load.js';
import { formatTime } from '../text/misc.js';

/** @param {string} origin */
export function renderFloorsPage(origin) {
	const d = floorsPage();
	const body = html`
<h1>Les étages</h1>
<p class="muted">${d.pitch}</p>
<p class="plaque">Le musée compte <strong>${d.roomCount} salles</strong>, de 2006 à 2046.</p>
<ol class="floors">
	${d.floors.map(
		(f) => html`<li>
		<a class="floor" href="/etage/${f.id}"><span class="num">${f.id}</span> ${f.label}</a>
		<ul>${f.rooms.map((r) => html`<li><a href="${r.path}">${r.title ?? 'Salle en travaux'}</a></li>`)}</ul>
	</li>`
	)}
</ol>
<p class="muted">Descendre d’un étage, c’est reculer de dix ans.</p>`;
	return page({ title: 'Les étages', origin, body });
}

/** @param {string} origin @param {string} f */
export function renderFloorPage(origin, f) {
	const d = floorPage(f);
	if (!d) return null;
	const body = html`
<p class="muted"><a href="/etages">Étages</a> ›</p>
<h1 class="${d.hidden ? 'hidden-floor' : ''}">Étage ${d.id} <span class="muted">· ${d.label}</span></h1>
${String(d.id) === '0' ? html`<p class="plaque">Hall d’entrée — le musée compte <strong>${d.roomCount} salles</strong>.</p>` : ''}
<div class="rooms">
	${d.rooms.map(
		(r) => html`<a class="room-card" href="${r.path}">
		<span class="id">Salle ${r.id}</span>
		<strong>${r.title ?? 'Salle en travaux'}</strong>
		${r.exhibits.length ? html`<ul>${r.exhibits.map((e) => html`<li>${e.title} <span class="muted">(${e.year})</span></li>`)}</ul>` : ''}
		<span class="marks">${r.stairs ? '▲▼ escalier ' : ''}${r.exit ? '★ sortie' : ''}</span>
	</a>`
	)}
</div>`;
	return page({ title: `Étage ${d.id}`, origin, body });
}

/** @param {string[]} grid @param {{x:number,y:number}} player @param {Array<{x:number,y:number}>} trail @param {string} palette */
function gridHtml(grid, player, trail, palette) {
	const walked = new Set(trail.map((p) => `${p.x},${p.y}`));
	const cols = Math.max(...grid.map((r) => [...r].length));
	/** @param {string} ch @param {number} x @param {number} y */
	const tile = (ch, x, y) => {
		if (player.x === x && player.y === y) return html`<span class="tile player" title="toi">@</span>`;
		const w = walked.has(`${x},${y}`) ? ' walked' : '';
		if (ch === '#' || ch === '%') return html`<span class="tile wall"></span>`;
		if (ch === '^') return html`<span class="tile stairs" title="escalier montant">▲</span>`;
		if (ch === 'v') return html`<span class="tile stairs" title="escalier descendant">▼</span>`;
		if (ch === 'X') return html`<span class="tile exit" title="sortie">★</span>`;
		if (/^[1-9]$/.test(ch)) return html`<span class="tile door" title="porte ${ch}">${ch}</span>`;
		if (/^[a-f]$/.test(ch)) return html`<span class="tile exhibit${w}" title="objet exposé">◆</span>`;
		return html`<span class="tile${w}"></span>`;
	};
	return html`<div class="grid p-${palette}" style="--cols: ${cols}" role="img" aria-label="Plan de la salle">${grid.map(
		(row, y) => [...row].map((ch, x) => tile(ch, x, y))
	)}</div>`;
}

const ROOM_SCRIPT = `
const keys = { z: 'z', w: 'z', ArrowUp: 'z', q: 'q', a: 'q', ArrowLeft: 'q', s: 's', ArrowDown: 's', d: 'd', ArrowRight: 'd' };
addEventListener('keydown', (e) => {
	if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
	const m = keys[e.key];
	const link = m ? document.querySelector('[data-move="' + m + '"]') : e.key === 'Enter' ? document.querySelector('[data-pass]') : null;
	if (link) { e.preventDefault(); location.href = link.href; }
});`;

/**
 * @param {string} origin @param {string} f @param {string} n @param {string} moves
 * @param {string|null} from @param {string|null} livre  feedback after a guestbook post
 */
export async function renderRoomPage(origin, f, n, moves, from, livre) {
	const d = await roomPage(f, n, moves, from);
	if (!d) return null;
	const e = d.exit;
	let controls;
	if (e?.kind === 'exit') controls = html`<p class="event">★ Sortie ! Retour vers 2046.</p>`;
	else if (e?.href)
		controls = html`<p class="event">${e.kind === 'door' ? `Porte ${e.plaque}` : e.kind === 'up' ? 'Escalier ▲' : 'Escalier ▼'} → <strong>${e.title}</strong></p>
		${e.sequence ? html`<p class="seq">Séquence ${e.sequence.join(' → ')} : la réalité se plie.</p>` : ''}
		<a class="btn" data-pass href="${e.href}">Passer</a>`;
	else if (e) controls = html`<p class="event muted">Cette porte ne mène nulle part. Pour l’instant.</p>`;
	else
		controls = html`<nav class="pad" aria-label="Déplacements">
			<a class="btn up" data-move="z" href="${d.move.z}" aria-label="Haut (Z)">Z ↑</a>
			<a class="btn left" data-move="q" href="${d.move.q}" aria-label="Gauche (Q)">Q ←</a>
			<a class="btn down" data-move="s" href="${d.move.s}" aria-label="Bas (S)">S ↓</a>
			<a class="btn right" data-move="d" href="${d.move.d}" aria-label="Droite (D)">D →</a>
		</nav>`;
	const plural = d.bumps > 1 ? 's' : '';

	const body = html`
<p class="muted"><a href="/etages">Étages</a> › <a href="/etage/${d.floor.id}">Étage ${d.floor.id} · ${d.floor.label}</a> ›</p>
<h1>${d.title}</h1>
<p class="muted">Salle ${d.id}</p>
<section class="maze" aria-label="Se déplacer dans la salle">
	${gridHtml(d.grid, d.player, d.trail, d.palette)}
	<div class="controls">
		${controls}
		<p class="muted small" aria-live="polite">${d.steps} pas${d.bumps ? ` · ${d.bumps} mur${plural} heurté${plural}` : ''}</p>
		<a class="small" href="${d.reset}">Revenir à l’entrée</a>
		<p class="muted small">Clavier : ZQSD, WASD ou flèches. Pour jouer vraiment : <a href="/">le jeu</a>.</p>
	</div>
</section>

<h2>Objets exposés</h2>
<div class="exhibits">
	${d.exhibits.map(
		(x) => html`<article class="${x.key === d.exhibitKey ? 'here' : ''}">
		<h3>${x.title} <span class="year">${x.year}</span></h3>
		<p>${x.text}</p>
		${x.fact ? html`<p class="fact">↳ ${x.fact}</p>` : ''}
	</article>`
	)}
</div>

<h2 id="livre-dor">Livre d’or</h2>
${livre === 'merci' ? html`<p class="ok" role="status">Merci, ton message est dans le livre d’or.</p>` : livre ? html`<p class="err" role="alert">${livre}</p>` : ''}
${d.guestbook.length
	? html`<ul class="book">${[...d.guestbook].reverse().map((m) => html`<li><strong>${m.pseudo}</strong> <span>${m.message}</span></li>`)}</ul>`
	: html`<p class="muted">Personne n’a encore signé.</p>`}
<form method="POST" action="${d.path}/livre-dor">
	<label>Pseudo <input name="pseudo" required minlength="3" maxlength="16" pattern="[A-Za-z0-9_\\-]+" autocomplete="nickname"></label>
	<label>Message <input name="message" required maxlength="140"></label>
	<button class="btn">Signer</button>
</form>
<p class="muted small">Depuis un terminal : <code>curl -sL -d "pseudo=toi&amp;message=bravo" ${origin}${d.path}/livre-dor</code></p>`;
	return page({ title: d.title, origin, body, script: ROOM_SCRIPT });
}

/** @param {string} origin */
export function renderMapPage(origin) {
	const d = mapPage();
	const body = html`
<h1>Plan du musée</h1>
<p class="muted">${d.floors.length} étages, ${d.roomCount} salles.</p>
<div class="building">
	<div class="roof" aria-hidden="true"></div>
	${d.floors.map(
		(f) => html`<section class="bfloor" aria-label="Étage ${f.id}">
		<a class="label" href="/etage/${f.id}"><span class="num">${f.id}</span> ${f.label}</a>
		<div class="brooms">${f.rooms.map(
			(r) => html`<a class="broom" href="${r.path}"><span class="id">${r.id}</span>${r.title ?? '…'} ${r.exit ? raw('<span class="mark">★</span>') : r.stairs ? raw('<span class="mark">↕</span>') : ''}</a>`
		)}</div>
	</section>`
	)}
</div>
<p class="muted">↕ escalier · ★ sortie</p>`;
	return page({ title: 'Plan', origin, body });
}

/** @param {string} origin @param {string} by */
export async function renderLeaderboardPage(origin, by) {
	const d = await leaderboardPage(by);
	const tabs = [
		['score', 'Score'],
		['time', 'Sortie la plus rapide'],
		['doors', 'Plus de portes']
	];
	const body = html`
<h1>Classement</h1>
<nav class="tabs" aria-label="Classements">${tabs.map(
		([b, label]) => html`<a href="?by=${b}" ${d.by === b ? raw('aria-current="page"') : ''}>${label}</a>`
	)}</nav>
${d.entries.length
	? html`<table><thead><tr><th>#</th><th>Pseudo</th><th>Score</th><th>Temps</th><th>Portes</th></tr></thead><tbody>${d.entries.map(
			(e, i) => html`<tr><td>${i + 1}</td><td>${e.pseudo}${e.foundArchive ? ' ◆' : ''}</td><td>${e.score}</td><td>${formatTime(e.timeMs)}</td><td>${e.doors}</td></tr>`
		)}</tbody></table>`
	: html`<p class="muted">Personne encore. La première place t’attend : <a href="/">jouer</a>.</p>`}`;
	return page({ title: 'Classement', origin, body });
}

/** @param {string} origin */
export function renderSharkPage(origin) {
	const d = sharkPage();
	const body = html`
<h1>Le requin-marteau</h1>
<p class="muted">Gardien du musée, venu de 2046. Il sent quand la réalité bugue.</p>
<pre class="shark" aria-hidden="true">${d.shark.join('\n')}</pre>
<p><strong>Astuce :</strong> ${d.tip}</p>`;
	return page({ title: 'Le requin', origin, body });
}

/** @param {string} origin */
export function renderHelpPage(origin) {
	const body = html`
<h1>Aide</h1>
<h2>Jouer</h2>
<p><a href="/">Lance le jeu</a> : atteins la salle de sortie de l’étage 4 avant la fin du compte à rebours.
Déplace-toi avec les flèches, WASD ou ZQSD ; Espace pour tirer ; E ou Entrée pour ouvrir un objet ou prendre l’escalier ; Échap pour la pause.</p>
<h2>Visiter sans jouer</h2>
<p>Parcours les <a href="/etages">étages</a> et le <a href="/carte">plan</a>. Dans une salle, déplace-toi avec les boutons Z Q S D ou le clavier : chaque pas s’ajoute à l’adresse.</p>
<h2>Depuis un terminal</h2>
<ul>
	<li><code>curl -sL ${origin}</code> l’accueil</li>
	<li><code>curl -sL ${origin}/etage/1/salle/2</code> une salle</li>
	<li><code>curl -sL ${origin}/etage/1/salle/2/sddd</code> s’y déplacer (z q s d)</li>
	<li><code>curl -sL -d "pseudo=toi&amp;message=bravo" ${origin}/etage/1/salle/2/livre-dor</code> signer le livre d’or</li>
	<li><code>curl -sL ${origin}/aide</code> toutes les commandes</li>
</ul>`;
	return page({ title: 'Aide', origin, body });
}

/** @param {string} origin @param {string} path */
export function renderNotFoundPage(origin, path) {
	const body = html`<h1>404</h1><p>Ce souvenir n’existe pas. Ou plus : <code>${path}</code></p><p><a href="/etages">Les étages</a></p>`;
	return page({ title: '404', origin, body });
}
