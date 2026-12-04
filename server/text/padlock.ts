// The padlock shown on a closed room (ascii_arts/padlock.txt, braille art).
import fs from 'node:fs';
import type { Paint } from './ansi.ts';
import type { Ctx } from './layout.ts';

const ART: string[] = fs
	.readFileSync(new URL('./ascii_arts/padlock.txt', import.meta.url), 'utf8')
	.trimEnd()
	.split('\n')
	.map((l) => l.replace(/\r$/, ''));

const BLANK = '⠀'; // empty braille cell
const SHACKLE_ROWS = 8; // rows 0-7: the shackle; below: the body
const KEYHOLE = { top: 11, bottom: 16, left: 10, right: 17 };

/** Number of raised dots in a braille character (0-8). */
const dots = (ch: string) => {
	let n = (ch.codePointAt(0) ?? 0x2800) - 0x2800;
	let count = 0;
	for (; n; n >>= 1) count += n & 1;
	return count;
};

/** Steel shackle, brass body, red keyhole, faint scratches in grey. */
export function renderPadlock(ctx: Ctx): string[] {
	const { c } = ctx;
	return ART.map((line, y) => {
		let out = '  ';
		let run = '';
		let paint: Paint | null = null;
		const flush = () => {
			out += paint ? paint(run) : run;
			run = '';
		};
		[...line].forEach((ch, x) => {
			const inKeyhole = y >= KEYHOLE.top && y <= KEYHOLE.bottom && x >= KEYHOLE.left && x <= KEYHOLE.right;
			const p: Paint | null =
				ch === BLANK
					? null
					: dots(ch) <= 2
						? c.gray
						: y < SHACKLE_ROWS
							? c.white
							: inKeyhole
								? c.brightRed
								: c.yellow;
			if (p !== paint) {
				flush();
				paint = p;
			}
			run += ch;
		});
		flush();
		return out;
	});
}
