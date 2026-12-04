// The door on the home screen: ASCII art from ascii_arts/door/base.txt, lit
// by rings of colour around the light source (the "*" in the middle of the
// door). `phase` moves the rings outwards; the home stream increments it
// slowly so the light keeps changing until the user hits Ctrl-C.
import fs from 'node:fs';
import type { Style } from './ansi.ts';
import type { Ctx } from './layout.ts';

const ART: string[] = fs
	.readFileSync(new URL('./ascii_arts/door/base.txt', import.meta.url), 'utf8')
	.replace(/\s+$/, '')
	.split('\n')
	.map((l) => l.replace(/\r$/, '').replace(/\s+$/, ''));

export const DOOR_HEIGHT = ART.length;
export const DOOR_WIDTH = Math.max(...ART.map((l) => [...l].length));
const INDENT = '  ';

// Light source: the "*" in the door, else the middle of the art.
const SOURCE = (() => {
	const y = ART.findIndex((l) => l.includes('*'));
	return y >= 0 ? { x: [...ART[y]].indexOf('*'), y } : { x: DOOR_WIDTH / 2, y: DOOR_HEIGHT / 2 };
})();

// Colours of the rings, from the light outwards (16-colour ANSI only).
const LIGHT: Style[] = [
	'brightWhite',
	'brightYellow',
	'yellow',
	'brightMagenta',
	'magenta',
	'blue',
	'cyan',
	'brightCyan'
];
const RING = 1.7; // ring thickness, in rows

function isFrame(x: number, y: number, len: number): boolean {
	return y === 0 || y === DOOR_HEIGHT - 1 || x < 2 || x >= len - 2;
}

function styleAt(x: number, y: number, len: number, phase: number): Style | 'bold-source' {
	if (isFrame(x, y, len)) return 'gray';
	const d = Math.hypot((x - SOURCE.x) / 2, y - SOURCE.y); // a column is half a row tall
	if (d < 1.2) return 'bold-source';
	const i = Math.floor(d / RING - phase);
	return LIGHT[((i % LIGHT.length) + LIGHT.length) % LIGHT.length];
}

/** The door, one string per line, coloured for this phase (plain when colours are off). */
export function renderDoor(ctx: Ctx, phase = 0): string[] {
	const { c } = ctx;
	if (!ctx.color) return ART.map((l) => INDENT + l);
	return ART.map((line, y) => {
		const chars = [...line];
		let out = INDENT;
		let run = '';
		let runStyle: string | null = null;
		const flush = () => {
			if (!run) return;
			if (runStyle === 'bold-source') out += c.bold(c.brightWhite(run));
			else if (runStyle) out += c[runStyle as Style](run);
			else out += run;
			run = '';
		};
		chars.forEach((ch, x) => {
			const style = ch === ' ' ? null : styleAt(x, y, chars.length, phase);
			if (style !== runStyle) {
				flush();
				runStyle = style;
			}
			run += ch;
		});
		flush();
		return out;
	});
}
