// The door on the home screen. ASCII art "Vanishing Point" by Felix Lee
// (https://www.asciiart.eu/art/878c0244c8baa8ca), kept signed "Lee" / "(FL)".
// Colours come from a depth map (ascii_arts/door/depth.txt), with small
// Perlin-noise variations; `phase` is the noise's third dimension, moved a
// little on each frame of the home stream.
import fs from 'node:fs';
import type { Style } from './ansi.ts';
import type { Ctx } from './layout.ts';

const ART: string[] = fs
	.readFileSync(new URL('./ascii_arts/door/base.txt', import.meta.url), 'utf8')
	.replace(/\s+$/, '')
	.split('\n')
	.map((l) => l.replace(/\r$/, '').replace(/\s+$/, ''));

// One digit per character of the art, 0 (nearest) to 9 (farthest).
const DEPTH: number[][] = fs
	.readFileSync(new URL('./ascii_arts/door/depth.txt', import.meta.url), 'utf8')
	.trimEnd()
	.split('\n')
	.map((l) => [...l.replace(/\r$/, '')].map(Number));

export const DOOR_HEIGHT = ART.length;
export const DOOR_WIDTH = Math.max(...ART.map((l) => [...l].length));
const INDENT = '  ';

// Improved Perlin noise (Ken Perlin, 2002), 3D, with a fixed permutation so
// the same phase always gives the same picture.
const PERM = (() => {
	const p = Array.from({ length: 256 }, (_, i) => i);
	let seed = 2046;
	for (let i = 255; i > 0; i--) {
		seed = (seed * 1103515245 + 12345) & 0x7fffffff;
		const j = seed % (i + 1);
		[p[i], p[j]] = [p[j], p[i]];
	}
	return [...p, ...p];
})();
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (t: number, a: number, b: number) => a + t * (b - a);
function grad(hash: number, x: number, y: number, z: number): number {
	const h = hash & 15;
	const u = h < 8 ? x : y;
	const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
	return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}
/** Perlin noise in about [-1, 1]. */
export function perlin(x: number, y: number, z: number): number {
	const X = Math.floor(x) & 255;
	const Y = Math.floor(y) & 255;
	const Z = Math.floor(z) & 255;
	x -= Math.floor(x);
	y -= Math.floor(y);
	z -= Math.floor(z);
	const u = fade(x);
	const v = fade(y);
	const w = fade(z);
	const A = PERM[X] + Y;
	const AA = PERM[A] + Z;
	const AB = PERM[A + 1] + Z;
	const B = PERM[X + 1] + Y;
	const BA = PERM[B] + Z;
	const BB = PERM[B + 1] + Z;
	return lerp(
		w,
		lerp(
			v,
			lerp(u, grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z)),
			lerp(u, grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z))
		),
		lerp(
			v,
			lerp(u, grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1)),
			lerp(u, grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1))
		)
	);
}

// Colour by depth (ascii_arts/door/depth.txt: 0 = nearest, 9 = farthest).
// The light comes from behind the door: the near walls are dark blue, the
// corridor brightens towards the door, the door panel glows warm.
const RAMP: Style[] = [
	'gray', // 0: the 88 frame around the picture
	'blue',
	'blue',
	'brightBlue',
	'cyan',
	'cyan',
	'brightCyan',
	'white',
	'brightWhite', // 8: door frame and lintel
	'brightYellow' // 9: door panel
];
// The door panel varies between its own warm shades.
const PANEL: Style[] = ['yellow', 'brightYellow', 'brightWhite'];
const SCALE_X = 0.09; // a column is half as wide as a row is tall
const SCALE_Y = 0.18;
const SHIFT = 0.45; // noise beyond ±SHIFT moves a character one shade up or down

function styleAt(x: number, y: number, phase: number): Style {
	const d = DEPTH[y]?.[x] ?? 0;
	if (d === 0) return RAMP[0];
	// Small variations: Perlin noise nudges a character one shade at most.
	const n = perlin(x * SCALE_X, y * SCALE_Y, phase);
	const step = n > SHIFT ? 1 : n < -SHIFT ? -1 : 0;
	if (d === 9) return PANEL[1 + step];
	return RAMP[Math.min(8, Math.max(1, d + step))];
}

/** The door, one string per line, coloured for this phase (plain when colours are off). */
export function renderDoor(ctx: Ctx, phase = 0): string[] {
	const { c } = ctx;
	if (!ctx.color) return ART.map((l) => INDENT + l);
	return ART.map((line, y) => {
		const chars = [...line];
		let out = INDENT;
		let run = '';
		let runStyle: Style | null = null;
		const flush = () => {
			if (!run) return;
			out += runStyle ? c[runStyle](run) : run;
			run = '';
		};
		chars.forEach((ch, x) => {
			const style = ch === ' ' ? null : styleAt(x, y, phase);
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
