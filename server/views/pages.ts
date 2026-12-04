// HTML visit pages (SPEC 5.3, "Le navigateur reçoit"): the museum without the
// game, from the same museum.json as the game and the terminal.
import { html, raw, page, type Raw } from './html.ts';
import { floorsPage, floorPage, roomPage, mapPage, leaderboardPage, sharkPage } from './load.ts';
import { formatTime } from '../text/misc.ts';
import type { Pos } from '../text/maze.ts';
import { isDoor, isExhibit, isWall, STAIRS_UP, STAIRS_DOWN, EXIT } from '../text/legend.ts';

export function renderFloorsPage(origin: string): string {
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

export function renderFloorPage(origin: string, f: string): string | null {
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

/** The room grid as HTML tiles (same legend as curl, SPEC 5.2). */
function gridHtml(grid: string[], spawn: Pos, palette: string): Raw {
	const cols = Math.max(...grid.map((r) => [...r].length));
	const tile = (ch: string, x: number, y: number): Raw => {
		if (spawn.x === x && spawn.y === y) return html`<span class="tile player" title="entrée">@</span>`;
		if (isWall(ch)) return html`<span class="tile wall"></span>`;
		if (ch === STAIRS_UP) return html`<span class="tile stairs" title="escalier montant">▲</span>`;
		if (ch === STAIRS_DOWN) return html`<span class="tile stairs" title="escalier descendant">▼</span>`;
		if (ch === EXIT) return html`<span class="tile exit" title="sortie">★</span>`;
		if (isDoor(ch)) return html`<span class="tile door" title="porte ${ch}">${ch}</span>`;
		if (isExhibit(ch)) return html`<span class="tile exhibit" title="objet exposé">◆</span>`;
		return html`<span class="tile"></span>`;
	};
	return html`<div class="grid p-${palette}" style="--cols: ${cols}" role="img" aria-label="Plan de la salle">${grid.map(
		(row, y) => [...row].map((ch, x) => tile(ch, x, y))
	)}</div>`;
}

/** `livre`: feedback after a guestbook post ("merci" or an error message). */
export async function renderRoomPage(origin: string, f: string, n: string, livre: string | null): Promise<string | null> {
	const d = await roomPage(f, n);
	if (!d) return null;
	const body = html`
<p class="muted"><a href="/etages">Étages</a> › <a href="/etage/${d.floor.id}">Étage ${d.floor.id} · ${d.floor.label}</a> ›</p>
<h1>${d.title}</h1>
<p class="muted">Salle ${d.id}</p>
<section class="maze" aria-label="Plan de la salle">
	${gridHtml(d.grid, d.spawn, d.palette)}
	<div class="controls">
		<p class="muted small">@ entrée · ◆ objet · chiffres : portes · ▲▼ escalier · ★ sortie</p>
		<p class="muted small">Pour parcourir la salle : <a href="/">le jeu</a>.</p>
	</div>
</section>

<h2>Objets exposés</h2>
<div class="exhibits">
	${d.exhibits.map(
		(x) => html`<article>
		<h3>${x.title} <span class="year">${x.year}</span></h3>
		<p>${x.text}</p>
		${x.fact ? html`<p class="fact">↳ ${x.fact}</p>` : ''}
	</article>`
	)}
</div>

<h2 id="livre-dor">Livre d’or</h2>
${livre === 'merci' ? html`<p class="ok" role="status">Merci, ton message est dans le livre d’or.</p>` : livre ? html`<p class="err" role="alert">${livre}</p>` : ''}
${
	d.guestbook.length
		? html`<ul class="book">${[...d.guestbook].reverse().map((m) => html`<li><strong>${m.pseudo}</strong> <span>${m.message}</span></li>`)}</ul>`
		: html`<p class="muted">Personne n’a encore signé.</p>`
}
<form method="POST" action="${d.path}/livre-dor">
	<label>Pseudo <input name="pseudo" required minlength="3" maxlength="16" pattern="[A-Za-z0-9_\\-]+" autocomplete="nickname"></label>
	<label>Message <input name="message" required maxlength="140"></label>
	<button class="btn">Signer</button>
</form>
<p class="muted small">Depuis un terminal : <code>curl -sL -d "pseudo=toi&amp;message=bravo" ${origin}${d.path}/livre-dor</code></p>`;
	return page({ title: d.title, origin, body });
}

export function renderMapPage(origin: string): string {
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
			(r) =>
				html`<a class="broom" href="${r.path}"><span class="id">${r.id}</span>${r.title ?? '…'} ${
					r.exit ? raw('<span class="mark">★</span>') : r.stairs ? raw('<span class="mark">↕</span>') : ''
				}</a>`
		)}</div>
	</section>`
	)}
</div>
<p class="muted">↕ escalier · ★ sortie</p>`;
	return page({ title: 'Plan', origin, body });
}

export async function renderLeaderboardPage(origin: string, by: string): Promise<string> {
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
${
	d.entries.length
		? html`<table><thead><tr><th>#</th><th>Pseudo</th><th>Score</th><th>Temps</th><th>Portes</th></tr></thead><tbody>${d.entries.map(
				(e, i) =>
					html`<tr><td>${i + 1}</td><td>${e.pseudo}${e.foundArchive ? ' ◆' : ''}</td><td>${e.score}</td><td>${formatTime(e.timeMs)}</td><td>${e.doors}</td></tr>`
			)}</tbody></table>`
		: html`<p class="muted">Personne encore. La première place t’attend : <a href="/">jouer</a>.</p>`
}`;
	return page({ title: 'Classement', origin, body });
}

export function renderSharkPage(origin: string): string {
	const d = sharkPage();
	const body = html`
<h1>Le requin-marteau</h1>
<p class="muted">Gardien du musée, venu de 2046. Il sent quand la réalité bugue.</p>
<pre class="shark" aria-hidden="true">${d.shark.join('\n')}</pre>
<p><strong>Astuce :</strong> ${d.tip}</p>`;
	return page({ title: 'Le requin', origin, body });
}

export function renderHelpPage(origin: string): string {
	const body = html`
<h1>Aide</h1>
<h2>Jouer</h2>
<p><a href="/">Lance le jeu</a> : atteins la salle de sortie de l’étage 4 avant la fin du compte à rebours.
Déplace-toi avec les flèches, WASD ou ZQSD ; Espace pour tirer ; E ou Entrée pour ouvrir un objet ou prendre l’escalier ; Échap pour la pause.</p>
<h2>Visiter sans jouer</h2>
<p>Parcours les <a href="/etages">étages</a> et le <a href="/carte">plan</a> : chaque salle montre son plan, ses objets exposés et son livre d’or.</p>
<h2>Depuis un terminal</h2>
<ul>
	<li><code>curl -sL ${origin}</code> l’accueil : un générique, puis la porte</li>
	<li><code>curl -sL ${origin}/aide</code> toutes les commandes</li>
	<li><code>curl -sL ${origin}/etage/1/salle/2</code> une salle</li>
	<li><code>curl -sL ${origin}/etage/1/salle/2/sddd</code> s’y déplacer (z q s d)</li>
	<li><code>curl -sL -d "pseudo=toi&amp;message=bravo" ${origin}/etage/1/salle/2/livre-dor</code> signer le livre d’or</li>
	<li><code>curl -sL '${origin}/?anim'</code> l’accueil animé</li>
	<li><code>curl -sL '${origin}/?no_colors'</code> sans couleurs</li>
</ul>
<h2>Crédits</h2>
<p>La porte de l’accueil curl est le dessin ASCII <a href="https://www.asciiart.eu/art/878c0244c8baa8ca">« Vanishing Point »</a> de Felix Lee.
Le cadenas des salles fermées vient d’<a href="https://emojicombos.com/padlock-ascii-art">emojicombos.com</a>.</p>`;
	return page({ title: 'Aide', origin, body });
}

export function renderNotFoundPage(origin: string, path: string): string {
	const body = html`<h1>404</h1><p>Ce souvenir n’existe pas. Ou plus : <code>${path}</code></p><p><a href="/etages">Les étages</a></p>`;
	return page({ title: '404', origin, body });
}
