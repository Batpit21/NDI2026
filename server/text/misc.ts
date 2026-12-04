// Smaller screens: aide, classement, requin, livre d'or, 404.
import { clean, pad, truncate, wrap, WIDTH } from './ansi.ts';
import { screen, title, commandLines, type Ctx } from './layout.ts';
import { guestbookLine } from './room.ts';
import { roomPath, type GuestbookEntry, type RoomWithId, type ScoreEntry } from './data.ts';
import { PITCH } from './pitch.ts';
import { ENTRY_ROOM } from './pass.ts';
import { SHARK, SHARK_CAPTION, paintShark } from './shark.ts';

export { SHARK };

/** /aide: everything the home screen does not say. */
export function renderHelp(ctx: Ctx): string {
	const { c } = ctx;
	const body = [
		'',
		...PITCH.map((l) => '  ' + c.italic(l)),
		...title(ctx, 'Visiter le musée depuis un terminal'),
		'',
		...commandLines(ctx, [
			['/', 'Accueil (la porte)'],
			['/etages', 'Les étages'],
			['/etage/1', 'Un étage'],
			['/etage/0/salle/1', 'Le hall d’entrée'],
			['/carte', 'Le plan'],
			['/classement?by=score', 'Classement'],
			['/requin', 'La mascotte']
		]),
		...title(ctx, 'La porte'),
		'',
		'  L’accueil joue un générique court, puis la lumière de la porte bouge',
		'  quelques secondes. Tout tient en moins de 10 s. Sans couleurs, la porte',
		'  s’affiche une fois, immobile.',
		'  ' + c.gray('Dessin « Vanishing Point » de Felix Lee (FL), asciiart.eu.'),
		...title(ctx, 'Se déplacer'),
		'',
		'  Ajoute des lettres à l’adresse d’une salle : ' +
			c.bold('z') +
			'↑ ' +
			c.bold('q') +
			'← ' +
			c.bold('s') +
			'↓ ' +
			c.bold('d') +
			'→',
		'  Les pas sont rejoués depuis l’entrée. Tu ne vois qu’à 4 cases autour',
		'  de ton chemin, et la fiche d’un objet s’ouvre quand tu marches dessus.',
		'',
		...commandLines(ctx, [['/etage/0/salle/1/sdddddd', 'Exemple']]),
		...title(ctx, 'Portes et escaliers'),
		'',
		'  Seul le hall est ouvert. Une porte ou un escalier t’arrête et te donne',
		'  la commande pour passer, avec sa clé : ' + ctx.c.bold('curl -sLG -d from=… -d key=…'),
		'  Garde ces -d pour avancer dans la salle suivante. Sans clé, porte fermée.',
		...title(ctx, "Livre d'or"),
		'',
		'  Pseudo : 3 à 16 caractères (lettres, chiffres, _ et -).',
		'  Message : 140 caractères maximum. Il apparaît aussi sur le site.',
		'',
		...commandLines(ctx, [[`curl -sL -d "pseudo=jury&message=bravo" ${ctx.base}/etage/1/salle/2/livre-dor`, 'Signer']]),
		...title(ctx, 'Options'),
		'',
		'  ' + c.bold('?no_colors') + '    sans couleurs ni animation (ou ?nocolor=1)',
		'  ' + c.bold('?format=text') + '  forcer le texte (navigateur)',
		'  ' + c.bold('curl -i') + '       pour lire aussi les en-têtes'
	];
	return screen(ctx, { subtitle: 'aide', body, next: [['/', 'Accueil']] });
}

/** /classement. `entries`: top 10 already sorted by the store; `by`: score | time | doors. */
export function renderLeaderboard(ctx: Ctx, entries: ScoreEntry[], by: string): string {
	const { c } = ctx;
	const labels: Record<string, string> = {
		score: 'Score',
		time: 'Sortie la plus rapide',
		doors: 'Plus de portes'
	};
	const body = [
		...title(ctx, `Classement · ${labels[by] ?? labels.score}`),
		'',
		'  ' +
			c.gray(pad('#', 4) + pad('Pseudo', 20) + pad('Score', 9, 'right') + pad('Temps', 10, 'right') + pad('Portes', 9, 'right')),
		'  ' + c.gray('─'.repeat(52))
	];
	if (!entries.length) body.push('  ' + c.gray('Personne encore. La première place t’attend.'));
	entries.slice(0, 10).forEach((e, i) => {
		const name = truncate(clean(e.pseudo), 16) + (e.foundArchive ? ' ◆' : '');
		const medal = [c.brightYellow, c.white, c.yellow][i] ?? ((s: string) => s);
		body.push(
			'  ' +
				medal(pad(String(i + 1), 4)) +
				medal(pad(name, 20)) +
				pad(String(e.score ?? 0), 9, 'right') +
				pad(formatTime(e.timeMs), 10, 'right') +
				pad(String(e.doors ?? 0), 9, 'right')
		);
	});
	return screen(ctx, {
		subtitle: 'classement',
		body,
		next: [
			['/classement?by=score', 'Par score'],
			['/classement?by=time', 'Les plus rapides'],
			['/classement?by=doors', 'Le plus de portes']
		]
	});
}

export function formatTime(ms: number | undefined): string {
	if (ms == null || !Number.isFinite(ms)) return '—';
	const s = Math.round(ms / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const TIPS = [
	'Les murs fissurés se cassent d’un tir. Les murs porteurs te coûtent 3 s.',
	'Toutes les portes se ressemblent. Leur effet, lui, change avec le temps.',
	'Descendre d’un étage, c’est reculer de dix ans. Jusqu’où peut-on descendre ?',
	'Appuie sur H : mon marteau repère les murs qui cèdent.',
	'Chaque objet ouvert rapporte 20 points. La lecture paie.',
	'Certaines portes, franchies dans le bon ordre, mènent ailleurs.',
	'Signe le livre d’or d’une salle : ton message apparaît aussi sur le site.'
];

/** /requin */
export function renderShark(ctx: Ctx, tipIndex = Math.floor(Math.random() * TIPS.length)): string {
	const { c } = ctx;
	const body = [
		'',
		...SHARK.map((l) => '  ' + paintShark(c, l)),
		'  ' + c.gray(SHARK_CAPTION),
		'',
		...wrap(TIPS[tipIndex % TIPS.length], WIDTH - 13).map((l, i) => '  ' + (i ? ' '.repeat(9) : c.bold('Astuce : ')) + l)
	];
	return screen(ctx, {
		subtitle: 'requin',
		body,
		next: [
			['/requin', 'Une autre astuce'],
			['/aide', 'Aide']
		]
	});
}

/** Confirmation after POST /etage/:f/salle/:n/livre-dor */
export function renderGuestbookResult(
	ctx: Ctx,
	room: RoomWithId,
	result: { ok: boolean; error?: string; guestbook: GuestbookEntry[] }
): string {
	const { c } = ctx;
	const body = [''];
	if (result.ok)
		body.push(
			'  ' + c.brightGreen('✔ Merci ! Ton message est dans le livre d’or de :'),
			'    ' + c.bold(truncate(clean(room.title), WIDTH - 6))
		);
	else body.push('  ' + c.brightRed('✘ ' + (result.error ?? 'Message refusé.')));
	body.push(...title(ctx, `Livre d'or · salle ${room.id}`));
	const gb = result.guestbook.slice(-5);
	if (!gb.length) body.push('  ' + c.gray('Vide.'));
	for (const m of gb) body.push(...guestbookLine(ctx, m));
	body.push('', '  ' + c.gray('Il est aussi affiché sur la page web de la salle.'));
	return screen(ctx, { subtitle: "livre d'or", body, next: [[roomPath(ENTRY_ROOM), 'Le hall d’entrée']] });
}

/** Unknown path */
export function renderNotFound(ctx: Ctx, pathname: string): string {
	const { c } = ctx;
	return screen(ctx, {
		subtitle: '404',
		body: ['', '  ' + c.brightRed('404') + ' · ' + truncate(clean(pathname), 60), '  Ce souvenir n’existe pas. Ou plus.'],
		next: [
			['/', 'Accueil'],
			['/aide', 'Aide']
		]
	});
}
