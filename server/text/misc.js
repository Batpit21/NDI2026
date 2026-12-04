// Smaller screens: aide, classement, requin, livre d'or, 404.
import { clean, pad, truncate, wrap, WIDTH } from './ansi.js';
import { screen, title, commandLines } from './layout.js';
import { guestbookLine } from './room.js';
import { roomPath } from './data.js';

/** /aide */
export function renderHelp(/** @type {import('./layout.js').Ctx} */ ctx) {
	const { c } = ctx;
	const body = [
		...title(ctx, 'Visiter le musée depuis un terminal'),
		'',
		...commandLines(ctx, [
			['/', 'Accueil'],
			['/intro', 'Générique (8 s)'],
			['/etages', 'Les étages'],
			['/etage/1', 'Un étage'],
			['/etage/1/salle/2', 'Une salle'],
			['/carte', 'Le plan'],
			['/classement?by=score', 'Classement'],
			['/requin', 'La mascotte']
		]),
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
		'  Les pas sont rejoués depuis l’entrée. Une porte ou un escalier t’arrête',
		'  et te donne l’adresse de la salle suivante.',
		'',
		...commandLines(ctx, [['/etage/1/salle/2/sdddddd', 'Exemple']]),
		...title(ctx, "Livre d'or"),
		'',
		'  Pseudo : 3 à 16 caractères (lettres, chiffres, _ et -).',
		'  Message : 140 caractères maximum. Il apparaît aussi sur le site.',
		'',
		...commandLines(ctx, [
			[`curl -sL -d "pseudo=jury&message=bravo" ${ctx.base}/etage/1/salle/2/livre-dor`, 'Signer']
		]),
		...title(ctx, 'Options'),
		'',
		'  ' + c.bold('?nocolor=1') + '    sans couleurs',
		'  ' + c.bold('?format=text') + '  forcer le texte (navigateur)',
		'  ' + c.bold('curl -i') + '       pour lire aussi les en-têtes'
	];
	return screen(ctx, { subtitle: 'aide', body, next: [['/', 'Accueil']] });
}

/**
 * /classement
 * @param {import('./layout.js').Ctx} ctx
 * @param {import('./data.js').ScoreEntry[]} entries  top 10 already sorted by the store
 * @param {string} by      score | time | doors
 */
export function renderLeaderboard(ctx, entries, by) {
	const { c } = ctx;
	const labels = /** @type {Record<string,string>} */ ({
		score: 'Score',
		time: 'Sortie la plus rapide',
		doors: 'Plus de portes'
	});
	const body = [
		...title(ctx, `Classement · ${labels[by] ?? labels.score}`),
		'',
		'  ' +
			c.gray(
				pad('#', 4) +
					pad('Pseudo', 20) +
					pad('Score', 9, 'right') +
					pad('Temps', 10, 'right') +
					pad('Portes', 9, 'right')
			),
		'  ' + c.gray('─'.repeat(52))
	];
	if (!entries.length) body.push('  ' + c.gray('Personne encore. La première place t’attend.'));
	entries.slice(0, 10).forEach((e, i) => {
		const name = truncate(clean(e.pseudo), 16) + (e.foundArchive ? ' ◆' : '');
		const medal =
			i === 0
				? c.brightYellow
				: i === 1
					? c.white
					: i === 2
						? c.yellow
						: (/** @type {string} */ s) => s;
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

/** @param {number|undefined} ms */
export function formatTime(ms) {
	if (ms == null || !Number.isFinite(ms)) return '—';
	const s = Math.round(ms / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Placeholder until P7 delivers the 12-line ASCII shark.
export const SHARK = [
	'   (o)==========(o)',
	'     \\____    ____/',
	'          |  |',
	'         /|  |\\',
	'        / |  | \\',
	'       /__|  |__\\',
	'          |  |',
	'          |  |',
	'           \\/',
	'           /\\',
	'          /  \\',
	'   Marto · gardien depuis 2046'
];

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
export function renderShark(
	/** @type {import('./layout.js').Ctx} */ ctx,
	tipIndex = Math.floor(Math.random() * TIPS.length)
) {
	const { c } = ctx;
	const body = [
		'',
		...SHARK.map((l, i) => '  ' + (i === SHARK.length - 1 ? c.gray(l) : c.brightCyan(l))),
		'',
		...wrap(TIPS[tipIndex % TIPS.length], WIDTH - 13).map(
			(l, i) => '  ' + (i ? ' '.repeat(9) : c.bold('Astuce : ')) + l
		)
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

/**
 * Confirmation after POST /etage/:f/salle/:n/livre-dor
 * @param {import('./layout.js').Ctx} ctx
 * @param {import('./data.js').RoomWithId} room
 * @param {{ ok: boolean, error?: string, guestbook: import('./data.js').GuestbookEntry[] }} result
 */
export function renderGuestbookResult(ctx, room, result) {
	const { c } = ctx;
	const body = [''];
	if (result.ok)
		body.push(
			'  ' +
				c.brightGreen(
					'✔ Merci ! Ton message est dans le livre d’or de « ' +
						truncate(clean(room.title), 30) +
						' ».'
				)
		);
	else body.push('  ' + c.brightRed('✘ ' + (result.error ?? 'Message refusé.')));
	body.push(...title(ctx, `Livre d'or · salle ${room.id}`));
	const gb = result.guestbook.slice(-5);
	if (!gb.length) body.push('  ' + c.gray('Vide.'));
	for (const m of gb) body.push(...guestbookLine(ctx, m));
	body.push('', '  ' + c.gray('Il est aussi affiché sur la page web de la salle.'));
	return screen(ctx, {
		subtitle: "livre d'or",
		body,
		next: [[roomPath(room.id), 'Voir la salle']]
	});
}

/** Unknown path */
export function renderNotFound(
	/** @type {import('./layout.js').Ctx} */ ctx,
	/** @type {string} */ pathname
) {
	const { c } = ctx;
	return screen(ctx, {
		subtitle: '404',
		body: [
			'',
			'  ' + c.brightRed('404') + ' · ' + truncate(clean(pathname), 60),
			'  Ce souvenir n’existe pas. Ou plus.'
		],
		next: [
			['/', 'Accueil'],
			['/aide', 'Aide']
		]
	});
}
