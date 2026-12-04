// /intro: an 8-second animation streamed to the terminal, then it stops.
import { pad, WIDTH } from './ansi.js';
import { PITCH } from './home.js';

export const INTRO_MS = 8000;
const FRAMES = 16;

/**
 * Frames of the intro, each the same height so they overwrite each other.
 * @param {import('./layout.js').Ctx} ctx
 * @returns {{ frames: string[], delayMs: number, clear: string }}
 */
export function renderIntro(ctx) {
	const { c, color } = ctx;
	const inner = WIDTH - 6;
	/** @type {string[]} */
	const frames = [];
	for (let i = 0; i < FRAMES; i++) {
		const t = i / (FRAMES - 1); // 0 -> 1
		const year = Math.round(2046 - 20 * t);
		const memory = Math.round(100 * (1 - t * 0.9));
		const x = Math.round(t * (inner - 12));
		const glitch = i >= FRAMES - 4;
		const wave = '~'
			.repeat(inner)
			.split('')
			.map((ch, k) => ((k + i) % 6 === 0 ? '≈' : ch))
			.join('');
		const shark = ' '.repeat(x) + '(o)=====(o)>';
		const bar = '█'.repeat(Math.round(memory / 5)) + '░'.repeat(20 - Math.round(memory / 5));
		const lines = [
			'',
			'   ' + c.bold(c.brightCyan('MUSÉE DES SOUVENIRS DU FUTUR')),
			'',
			'   ' +
				c.gray('Année ') +
				c.bold(
					glitch && i % 2
						? c.brightRed(String(year).replace(/\d$/, '?'))
						: c.brightWhite(String(year))
				) +
				c.gray('   mémoire ') +
				(memory < 30 ? c.brightRed(bar) : c.cyan(bar)) +
				c.gray(` ${pad(String(memory), 3, 'right')} %`),
			'',
			'   ' + c.blue(wave),
			'   ' + c.brightCyan(pad(shark, inner)),
			'   ' + c.blue(wave),
			'',
			'   ' + c.italic(i >= 4 ? PITCH[0] : ''),
			'   ' + c.italic(i >= 8 ? PITCH[1] : ''),
			'   ' + c.italic(i >= 12 ? PITCH[2] : ''),
			''
		];
		frames.push(lines.map((l) => l.replace(/\s+$/, '')).join('\n'));
	}
	const end = [
		'',
		'   ' + c.bold('Entre :') + ' ' + c.brightGreen(`curl -sL ${ctx.base}/`),
		''
	].join('\n');

	if (!color) {
		// No escape codes at all: just a few frames one after the other.
		const few = [frames[0], frames[5], frames[10], frames[FRAMES - 1] + end];
		return { frames: few, delayMs: INTRO_MS / few.length, clear: '' };
	}
	frames[FRAMES - 1] += end;
	return { frames, delayMs: INTRO_MS / FRAMES, clear: '\x1b[2J\x1b[H' };
}
