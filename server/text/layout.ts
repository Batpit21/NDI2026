// Shared frame for every terminal screen: header, body, footer with the next
// commands and the copyright (2046 in the terminal: anomaly A7).
import { palette, pad, width, WIDTH, type Palette } from './ansi.ts';
import type { Museum } from './data.ts';

export interface Ctx {
	/** colour functions (identity when colours are off) */
	c: Palette;
	color: boolean;
	/** site origin, e.g. https://musee.example */
	base: string;
	museum: Museum;
}

/** [path or full curl command, description] */
export type Command = [string, string];

export function makeCtx({ base, color, museum }: { base: string; color: boolean; museum: Museum }): Ctx {
	return { c: palette(color), color, base: base.replace(/\/$/, ''), museum };
}

export const RULE = '─'.repeat(WIDTH - 4);

export function header(ctx: Ctx, subtitle = ''): string[] {
	const { c } = ctx;
	const left = c.bold(c.brightCyan('MUSÉE DES SOUVENIRS DU FUTUR'));
	const right = subtitle ? c.gray(subtitle) : '';
	const gap = Math.max(1, WIDTH - 4 - width(left) - width(right));
	return ['', '  ' + left + ' '.repeat(gap) + right, '  ' + c.gray(RULE)];
}

/**
 * The curl command for a path (full commands are kept as they are). URLs with
 * ? or & are quoted so the shell does not glob or background them.
 */
export function curlFor(ctx: Ctx, cmd: string): string {
	if (cmd.startsWith('curl')) return cmd;
	const keep = ctx.color ? '' : (cmd.includes('?') ? '&' : '?') + 'no_colors';
	const u = ctx.base + cmd + keep;
	return `curl -sL ${/[?&]/.test(u) ? `'${u}'` : u}`;
}

/**
 * A curl command that carries fields with -G -d (sent as a GET query string,
 * so the URL stays short and POST rate limits do not apply).
 */
export function curlWithFields(ctx: Ctx, path: string, fields: Record<string, string>): string {
	const d = Object.entries(fields)
		.map(([k, v]) => `-d ${k}=${v}`)
		.join(' ');
	const u = ctx.base + path + (ctx.color ? '' : '?no_colors');
	return `curl -sLG ${d} ${/[?&]/.test(u) ? `'${u}'` : u}`;
}

/** One command per entry. Fits on one line when possible. */
export function commandLines(ctx: Ctx, cmds: Command[]): string[] {
	const { c } = ctx;
	const out: string[] = [];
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

export function footer(ctx: Ctx, next: Command[], note?: string, nextTitle = 'Et maintenant ?'): string[] {
	const { c } = ctx;
	const lines = ['', '  ' + c.gray(RULE)];
	if (next.length) {
		lines.push('  ' + c.bold(nextTitle));
		lines.push(...commandLines(ctx, next));
	}
	const right = '© 2046';
	const left =
		note ?? (ctx.color ? 'Pas de couleur ? ajoute ?no_colors' : 'Couleurs coupées (?no_colors)');
	lines.push('');
	lines.push('  ' + c.gray(pad(left, WIDTH - 4 - right.length) + right));
	lines.push('');
	return lines;
}

/** Full screen. */
export function screen(
	ctx: Ctx,
	{
		subtitle,
		body,
		next,
		note,
		nextTitle
	}: { subtitle?: string; body: string[]; next: Command[]; note?: string; nextTitle?: string }
): string {
	return [...header(ctx, subtitle), ...body, ...footer(ctx, next, note, nextTitle)].join('\n');
}

/** A section title inside the body. */
export function title(ctx: Ctx, text: string): string[] {
	return ['', '  ' + ctx.c.bold(ctx.c.brightYellow(text))];
}
