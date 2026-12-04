// Start screen (pseudo + mode) and end screen (result + leaderboards), in HTML.
import type { Mode } from '../systems/state';
import { PSEUDO_RE, getLeaderboard, savePseudo, savedPseudo, type Board } from '../systems/leaderboard';
import { formatClock } from './hud';

function overlay(): HTMLDivElement {
	const d = document.createElement('div');
	d.className = 'screen';
	document.body.appendChild(d);
	return d;
}

/** Asks the pseudo (remembered in localStorage) and the mode. */
export function startScreen(title: string): Promise<{ mode: Mode; pseudo: string }> {
	const d = overlay();
	d.innerHTML = `
		<form class="screen-box">
			<h1></h1>
			<p class="pitch">Tu reviens de 2046. Tes souvenirs du futur s'effacent. Explore le musée des réussites de l'Humanité avant que le compte à rebours ne les efface tous — guidé par un requin-marteau qui sent quand la réalité bugue.</p>
			<label>Pseudo <input name="pseudo" maxlength="16" autocomplete="nickname" pattern="[A-Za-z0-9_\\-]{3,16}"></label>
			<p class="error" role="alert"></p>
			<fieldset>
				<legend>Mode</legend>
				<label><input type="radio" name="mode" value="chrono" checked> Chrono : 7 minutes pour sortir par l'étage 4</label>
				<label><input type="radio" name="mode" value="libre"> Visite libre : sans compte à rebours ni score</label>
			</fieldset>
			<button type="submit">Entrer dans le musée</button>
			<p class="keys">Flèches, WASD ou ZQSD · Espace : tirer · E ou Entrée : lire un objet, prendre l'escalier · Échap : pause</p>
		</form>`;
	d.querySelector('h1')!.textContent = title;
	const form = d.querySelector('form')!;
	const input = form.elements.namedItem('pseudo') as HTMLInputElement;
	const error = d.querySelector('.error') as HTMLParagraphElement;
	input.value = savedPseudo();
	input.focus();
	return new Promise((resolve) => {
		form.addEventListener('submit', (e) => {
			e.preventDefault();
			const mode = (new FormData(form).get('mode') as Mode) ?? 'chrono';
			const pseudo = input.value.trim();
			if (mode === 'chrono' && !PSEUDO_RE.test(pseudo)) {
				error.textContent = 'Pseudo : 3 à 16 caractères parmi A-Z a-z 0-9 _ -';
				input.focus();
				return;
			}
			if (PSEUDO_RE.test(pseudo)) savePseudo(pseudo);
			d.remove();
			resolve({ mode, pseudo: pseudo || 'visiteur' });
		});
	});
}

export interface EndResult {
	reason: 'exit' | 'timeout';
	chrono: boolean;
	score: number;
	timeMs: number;
	doors: number;
	foundArchive: boolean;
	rank: number | null;
}

/** Shows the result and the three leaderboards; "Rejouer" reloads the game. */
export function endScreen(r: EndResult): void {
	const d = overlay();
	const title = r.reason === 'exit' ? 'Retour vers 2046 !' : 'Tes souvenirs se sont effacés.';
	d.innerHTML = `
		<div class="screen-box">
			<h1></h1>
			<p class="result"></p>
			<nav class="tabs" aria-label="Classements">
				<button data-by="score">Score</button><button data-by="time">Sortie la plus rapide</button><button data-by="doors">Plus de portes</button>
			</nav>
			<ol class="board" aria-live="polite"></ol>
			<button class="again">Rejouer</button>
		</div>`;
	d.querySelector('h1')!.textContent = title;
	d.querySelector('.result')!.textContent = r.chrono
		? `Score ${Math.round(r.score)} · ${formatClock(r.timeMs / 1000)} · ${r.doors} portes${r.rank ? ` · ${r.rank === 1 ? '1ᵉʳ' : `${r.rank}ᵉ`} au classement` : ''}`
		: `Visite libre · ${formatClock(r.timeMs / 1000)} · ${r.doors} portes`;
	const board = d.querySelector('.board') as HTMLOListElement;
	const show = async (by: Board) => {
		d.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.by === by)));
		const entries = await getLeaderboard(by);
		board.replaceChildren(
			...entries.map((e) => {
				const li = document.createElement('li');
				// The ◆ marks runs that found floor -1, without explanation (a clue).
				li.textContent = `${e.pseudo}${e.foundArchive ? ' ◆' : ''} — ${by === 'time' ? formatClock(e.timeMs / 1000) : by === 'doors' ? `${e.doors} portes` : e.score}`;
				return li;
			})
		);
		if (!entries.length) board.innerHTML = '<li>Personne encore.</li>';
	};
	d.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.addEventListener('click', () => void show(b.dataset.by as Board)));
	d.querySelector('.again')!.addEventListener('click', () => location.assign('/'));
	void show('score');
	(d.querySelector('.again') as HTMLButtonElement).focus();
}
