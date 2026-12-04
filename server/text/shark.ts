// The hammerhead for /requin, from ascii_arts/hammerhead/one.txt.
import fs from 'node:fs';
import type { Palette } from './ansi.ts';

export const SHARK: string[] = fs
	.readFileSync(new URL('./ascii_arts/hammerhead/one.txt', import.meta.url), 'utf8')
	.trimEnd()
	.split('\n')
	.map((l) => l.replace(/\r$/, '').replace(/\s+$/, ''));

export const SHARK_CAPTION = 'Marto · gardien depuis 2046';

/** Colour by character: eyes bright, body cyan, outline and fins blue. */
export function paintShark(c: Palette, line: string): string {
	let out = '';
	let run = '';
	let paint: ((s: string) => string) | null = null;
	const flush = () => {
		out += paint ? paint(run) : run;
		run = '';
	};
	for (const ch of line) {
		const p =
			ch === ' '
				? null
				: ch === '*' || ch === '~'
					? c.brightWhite
					: ch === '#'
						? c.brightCyan
						: ch === '=' || ch === '_'
							? c.cyan
							: c.blue;
		if (p !== paint) {
			flush();
			paint = p;
		}
		run += ch;
	}
	flush();
	return out;
}
