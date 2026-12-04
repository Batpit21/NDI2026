// Home screen (/), eliminatory for the curl challenge (SPEC 5.3): the name,
// the 3-line pitch and the command list, then the door with two links under
// it. With colours a short intro plays first and the door's light shifts for
// a few seconds; the whole stream ends in about 8 s, well within
// `curl --max-time 10`. With ?no_colors (or ?nocolor=1) it is printed once.
import { pad, width, WIDTH } from './ansi.ts';
import { commandLines, header, title, type Command, type Ctx } from './layout.ts';
import { renderDoor, DOOR_HEIGHT } from './door.ts';
import { renderIntro } from './intro.ts';

import { PITCH } from './pitch.ts';

export { PITCH };

/** The command list (SPEC 5.3: "accueil : nom, pitch en 3 lignes, liste des commandes"). */
const COMMANDS: Command[] = [
	['/etages', 'Les étages'],
	['/etage/1/salle/2', 'Une salle'],
	['/etage/1/salle/2/sddd', 'S’y déplacer (zqsd)'],
	['/carte', 'Le plan'],
	['/classement', 'Le classement'],
	['/requin', 'Le requin-marteau']
];

const LINKS: Command[] = [
	['/etage/1', 'Premier étage'],
	['/aide', 'Aide']
];

/** The two links under the door, with © 2046 at the right of the last one (A7). */
function links(ctx: Ctx): string[] {
	const lines = commandLines(ctx, LINKS);
	const last = lines.length - 1;
	const copy = ctx.c.gray('© 2046');
	if (width(lines[last]) + 2 + 6 <= WIDTH) lines[last] = pad(lines[last], WIDTH - 6) + copy;
	else lines.push(pad('', WIDTH - 6) + copy);
	return lines;
}

/** Name, pitch and commands: everything above the door. */
function intro(ctx: Ctx): string[] {
	const { c } = ctx;
	return [
		...header(ctx, 'accueil'),
		'',
		...PITCH.map((l) => '  ' + c.italic(l)),
		...title(ctx, 'Commandes'),
		...commandLines(ctx, COMMANDS),
		''
	];
}

/**
 * The whole home screen, printed once (no colour) or at the end of the stream.
 * The door is the last block before its two links, so the stream can redraw
 * it in place.
 */
export function renderHome(ctx: Ctx, phase = 0): string {
	return [...intro(ctx), ...renderDoor(ctx, phase), ...after(ctx)].join('\n');
}

/** What follows the door: a blank line, the two links, the final newline. */
function after(ctx: Ctx): string[] {
	return ['', ...links(ctx), ''];
}

const INTRO_MS = 4800; // the intro, faster than on /intro
const TICK_MS = 250; // door light refresh
const GLOW_TICKS = 14; // 3.5 s of moving light, then the links and the end
const PHASE_STEP = 0.08; // how far the noise drifts per tick

/**
 * The full home stream: intro, then name, pitch, commands and the door whose
 * light moves for a few seconds, then the two links; about 8 s in all.
 *
 * Terminal constraints:
 * - curl only flushes its output at newlines, so every chunk ends with one.
 * - Moving the cursor up stops at the top of the window, so a redraw must not
 *   reach above it: while the light moves nothing is printed under the door
 *   (a redraw spans DOOR_HEIGHT + 1 rows, fine in an 80x24 terminal). The
 *   links come once the light settles, and the final screen is exactly
 *   renderHome().
 */
export function homeStream(ctx: Ctx): ReadableStream<Uint8Array> {
	const enc = new TextEncoder();
	const anim = renderIntro(ctx, { invite: false, durationMs: INTRO_MS });
	let timer: ReturnType<typeof setTimeout> | undefined;
	let stopped = false;

	return new ReadableStream({
		start(controller) {
			const send = (s: string) => {
				if (!stopped) controller.enqueue(enc.encode(s));
			};
			let i = 0;
			const playIntro = () => {
				send(anim.clear + anim.frames[i] + '\n');
				i++;
				timer = setTimeout(i < anim.frames.length ? playIntro : showDoor, anim.delayMs);
			};
			let phase = 0;
			let ticks = 0;
			const showDoor = () => {
				send('\x1b[2J\x1b[H' + [...intro(ctx), ...renderDoor(ctx, phase)].join('\n') + '\n');
				timer = setTimeout(glow, TICK_MS);
			};
			const glow = () => {
				if (ticks++ >= GLOW_TICKS) {
					send(after(ctx).join('\n'));
					stopped = true;
					controller.close();
					return;
				}
				phase += PHASE_STEP;
				// From the line under the door up to its top, redraw, back under it.
				send(`\x1b[${DOOR_HEIGHT}A\r` + renderDoor(ctx, phase).join('\n') + '\n');
				timer = setTimeout(glow, TICK_MS);
			};
			playIntro();
		},
		cancel() {
			stopped = true;
			clearTimeout(timer);
		}
	});
}
