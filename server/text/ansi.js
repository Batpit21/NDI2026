// ANSI helpers for terminal screens. Plain JS (no $lib aliases) so that
// scripts/check-width.js can import it directly with node.

export const WIDTH = 80;

const CODES = {
	bold: [1, 22],
	dim: [2, 22],
	italic: [3, 23],
	underline: [4, 24],
	inverse: [7, 27],
	black: [30, 39],
	red: [31, 39],
	green: [32, 39],
	yellow: [33, 39],
	blue: [34, 39],
	magenta: [35, 39],
	cyan: [36, 39],
	white: [37, 39],
	gray: [90, 39],
	brightRed: [91, 39],
	brightGreen: [92, 39],
	brightYellow: [93, 39],
	brightBlue: [94, 39],
	brightMagenta: [95, 39],
	brightCyan: [96, 39],
	brightWhite: [97, 39],
	bgCyan: [46, 49],
	bgYellow: [43, 49],
	bgMagenta: [45, 49]
};

/**
 * Colour functions; identity functions when colour is disabled (?nocolor=1).
 * @param {boolean} enabled
 * @returns {Record<keyof typeof CODES, (s: string) => string>}
 */
export function palette(enabled) {
	return /** @type {Record<keyof typeof CODES, (s: string) => string>} */ (
		Object.fromEntries(
			Object.entries(CODES).map(([name, [open, close]]) => [
				name,
				enabled
					? (/** @type {string} */ s) => `\x1b[${open}m${s}\x1b[${close}m`
					: (/** @type {string} */ s) => s
			])
		)
	);
}

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;?]*[A-Za-z]/g;

/** @param {string} s */
export function stripAnsi(s) {
	return s.replace(ANSI_RE, '');
}

/** Visible width in columns (one per code point, after stripping ANSI). */
export function width(/** @type {string} */ s) {
	return [...stripAnsi(s)].length;
}

/**
 * Remove control characters (ESC first) from data coming from users or files,
 * so nobody can inject escape codes into the jury's terminal.
 * @param {string | number | File | null | undefined} s
 */
export function clean(s) {
	return (
		(typeof s === 'string' ? s : typeof s === 'number' ? String(s) : '')
			// eslint-disable-next-line no-control-regex
			.replace(/\x1b/g, '')
			// eslint-disable-next-line no-control-regex
			.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '')
			.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
	);
}

/** Pad (or cut) to an exact visible width. */
export function pad(/** @type {string} */ s, /** @type {number} */ n, align = 'left') {
	const w = width(s);
	if (w > n) return truncate(s, n);
	const fill = ' '.repeat(n - w);
	if (align === 'right') return fill + s;
	if (align === 'center') {
		const left = Math.floor((n - w) / 2);
		return ' '.repeat(left) + s + ' '.repeat(n - w - left);
	}
	return s + fill;
}

/** Cut plain text to n columns with an ellipsis. Only use on text without ANSI. */
export function truncate(/** @type {string} */ s, /** @type {number} */ n) {
	const chars = [...stripAnsi(s)];
	if (chars.length <= n) return s;
	return chars.slice(0, Math.max(0, n - 1)).join('') + '…';
}

/**
 * Word-wrap plain text to `n` columns.
 * @param {string} text
 * @param {number} n
 * @returns {string[]}
 */
export function wrap(text, n) {
	/** @type {string[]} */
	const lines = [];
	for (const para of clean(text).split('\n')) {
		let line = '';
		for (const word of para.split(/\s+/).filter(Boolean)) {
			let w = word;
			while ([...w].length > n) {
				if (line) {
					lines.push(line);
					line = '';
				}
				lines.push([...w].slice(0, n).join(''));
				w = [...w].slice(n).join('');
			}
			if (!line) line = w;
			else if ([...line].length + 1 + [...w].length <= n) line += ' ' + w;
			else {
				lines.push(line);
				line = w;
			}
		}
		lines.push(line);
	}
	return lines;
}

/** Indent every line of a block. */
export function indent(/** @type {string[]} */ lines, by = 2) {
	const p = ' '.repeat(by);
	return lines.map((l) => (l ? p + l : l));
}
