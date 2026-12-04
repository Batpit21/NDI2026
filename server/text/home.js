import { screen } from './layout.js';

// The pitch, word for word from SPEC 1, cut in 3 lines.
export const PITCH = [
	"Tu reviens de 2046. Tes souvenirs du futur s'effacent. Explore le musée",
	"des réussites de l'Humanité avant que le compte à rebours ne les efface",
	'tous — guidé par un requin-marteau qui sent quand la réalité bugue.'
];

/** Placeholder banner until P7 delivers the real one. */
export function banner(/** @type {import('./layout.js').Ctx} */ ctx) {
	const { c } = ctx;
	return [
		'',
		c.cyan('     ╭────────────────────────────────────────────────────────────╮'),
		c.cyan('     │') +
			c.bold(c.brightCyan('   M U S É E   D E S   S O U V E N I R S   D U   F U T U R  ')) +
			c.cyan('│'),
		c.cyan('     │') +
			c.gray('   2006 ') +
			c.blue('━━━━━━━━━━━') +
			c.cyan('━━━━━━━━━━━') +
			c.brightCyan('━━━━━━━━━━━') +
			c.brightMagenta('━━━━━━━━━━━') +
			c.gray(' 2046    ') +
			c.cyan('│'),
		c.cyan('     ╰────────────────────────────────────────────────────────────╯')
	];
}

/** @param {import('./layout.js').Ctx} ctx */
export function renderHome(ctx) {
	const { c } = ctx;
	const body = [...banner(ctx), '', ...PITCH.map((l) => '  ' + c.italic(l))];
	return screen(ctx, {
		subtitle: 'accueil',
		body,
		nextTitle: 'Commandes',
		next: [
			['/intro', 'Le générique (8 s)'],
			['/etages', 'Les étages'],
			['/etage/0/salle/1', 'Entrer dans le hall'],
			['/etage/1/salle/2', 'Une vraie salle'],
			['/carte', 'Le plan du musée'],
			['/classement', 'Le classement'],
			['/requin', 'Le requin-marteau'],
			['/aide', "Toute l'aide"]
		]
	});
}
