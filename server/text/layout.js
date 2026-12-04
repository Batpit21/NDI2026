// Shared frame for every terminal screen: header, body, footer with the next
// commands and the copyright (2046 in the terminal: anomaly A7).
import { palette, pad, width, WIDTH } from './ansi.js';

/**
 * @typedef {object} Ctx
 * @property {ReturnType<typeof palette>} c   colour functions
 * @property {boolean} color                  colours enabled
 * @property {string} base                    site origin, e.g. https://musee.example
 * @property {import('./data.js').Museum} museum
 */

/** @param {{ base: string, color: boolean, museum: import('./data.js').Museum }} o @returns {Ctx} */
export function makeCtx({ base, color, museum }) {
	return { c: palette(color), color, base: base.replace(/\/$/, ''), museum };
}

export const RULE = '─'.repeat(WIDTH - 4);

/** @param {Ctx} ctx @param {string} [subtitle] */
export function header(ctx, subtitle = '') {
	const { c } = ctx;
	const left = c.bold(c.brightCyan('MUSÉE DES SOUVENIRS DU FUTUR'));
	const right = subtitle ? c.gray(subtitle) : '';
	const gap = Math.max(1, WIDTH - 4 - width(left) - width(right));
	return ['', '  ' + left + ' '.repeat(gap) + right, '  ' + c.gray(RULE)];
}

/**
 * The curl command for a path (full commands are kept as they are). URLs with
 * ? or & are quoted so the shell does not glob or background them.
 * @param {Ctx} ctx @param {string} cmd
 */
export function curlFor(ctx, cmd) {
	if (cmd.startsWith('curl')) return cmd;
	const keep = ctx.color ? '' : (cmd.includes('?') ? '&' : '?') + 'nocolor=1';
	const u = ctx.base + cmd + keep;
	return `curl -sL ${/[?&]/.test(u) ? `'${u}'` : u}`;
}

/**
 * One command per entry: [path, description]. Fits on one line when possible.
 * @param {Ctx} ctx @param {Array<[string, string]>} cmds
 */
export function commandLines(ctx, cmds) {
	const { c } = ctx;
	/** @type {string[]} */
	const out = [];
	for (const [cmd, desc] of cmds) {
		const full = curlFor(ctx, cmd);
		const line = '  ' + c.gray('▸ ') + pad(desc, 22) + c.brightGreen(full);
		if (width(line) <= WIDTH) out.push(line);
		else {
			out.push('  ' + c.gray('▸ ') + desc);
			if (width(full) + 4 <= WIDTH) out.push('    ' + c.brightGreen(full));
			else {
				// Too long: break before the URL with a shell line continuation.
				const i = full.lastIndexOf(' ');
				out.push('    ' + c.brightGreen(full.slice(0, i) + ' \\'));
				out.push('    ' + c.brightGreen(full.slice(i + 1)));
			}
		}
	}
	return out;
}

/** @param {Ctx} ctx @param {Array<[string, string]>} next @param {string} [note] @param {string} [nextTitle] */
export function footer(ctx, next, note, nextTitle = 'Et maintenant ?') {
	const { c } = ctx;
	const lines = ['', '  ' + c.gray(RULE)];
	if (next.length) {
		lines.push('  ' + c.bold(nextTitle));
		lines.push(...commandLines(ctx, next));
	}
	const right = '© 2046';
	const left =
		note ?? (ctx.color ? 'Pas de couleur ? ajoute ?nocolor=1' : 'Couleurs coupées (?nocolor=1)');
	lines.push('');
	lines.push('  ' + c.gray(pad(left, WIDTH - 4 - right.length) + right));
	lines.push('');
	return lines;
}

/**
 * Full screen.
 * @param {Ctx} ctx
 * @param {{ subtitle?: string, body: string[], next: Array<[string, string]>, note?: string, nextTitle?: string }} o
 */
export function screen(ctx, { subtitle, body, next, note, nextTitle }) {
	return [...header(ctx, subtitle), ...body, ...footer(ctx, next, note, nextTitle)].join('\n');
}

/** A section title inside the body. */
export function title(/** @type {Ctx} */ ctx, /** @type {string} */ text) {
	return ['', '  ' + ctx.c.bold(ctx.c.brightYellow(text))];
}
