// The door on the home screen: ASCII art from ascii_arts/door/base.txt, lit
// by a Perlin noise map over a few neighbouring shades. `phase` is the noise's
// third dimension: the home stream moves it slowly so the light keeps
// changing until the user hits Ctrl-C.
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

// Neighbouring shades only, dark to light (16-colour ANSI), so the light
// varies a little instead of flashing.
const SHADES: Style[] = ['blue', 'cyan', 'brightCyan', 'white', 'brightWhite'];
const SCALE_X = 0.09; // a column is half as wide as a row is tall
const SCALE_Y = 0.18;
const CONTRAST = 1.8;

function isFrame(x: number, y: number, len: number): boolean {
	return y === 0 || y === DOOR_HEIGHT - 1 || x < 2 || x >= len - 2;
}

function styleAt(x: number, y: number, len: number, phase: number): Style {
	if (isFrame(x, y, len)) return 'gray';
	// Perlin values cluster around 0: stretch them so every shade shows up.
	const n = CONTRAST * perlin(x * SCALE_X, y * SCALE_Y, phase);
	const k = Math.floor(((n + 1) / 2) * SHADES.length);
	return SHADES[Math.min(SHADES.length - 1, Math.max(0, k))];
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
