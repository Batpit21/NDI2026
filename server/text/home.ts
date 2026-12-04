// Home screen (/): the intro, then the door with two links under it. With
// colours the door's light keeps changing until Ctrl-C; with ?no_colors it is
// printed once, plain, and the response ends.
import { pad, width, WIDTH } from './ansi.ts';
import { commandLines, type Command, type Ctx } from './layout.ts';
import { renderDoor, DOOR_HEIGHT } from './door.ts';
import { renderIntro } from './intro.ts';

export { PITCH } from './pitch.ts';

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
	return lines;
}

/** Door + links, printed once (no colour, or the last frame of the stream). */
export function renderHome(ctx: Ctx, phase = 0): string {
	return [...renderDoor(ctx, phase), '', ...links(ctx), ''].join('\n');
}

const TICK_MS = 250; // door light refresh
const PHASE_STEP = 0.06; // how far the light rings move per tick
const MAX_MS = 10 * 60 * 1000; // stop eventually, so idle connections do not pile up

/**
 * The full home stream: intro, then the door whose light changes until the
 * client disconnects (Ctrl-C) or MAX_MS.
 */
export function homeStream(ctx: Ctx): ReadableStream<Uint8Array> {
	const enc = new TextEncoder();
	const intro = renderIntro(ctx, { invite: false });
	const below = 1 + links(ctx).length; // blank line + links, under the door
	let timer: ReturnType<typeof setTimeout> | undefined;
	let stopped = false;

	return new ReadableStream({
		start(controller) {
			const send = (s: string) => {
				if (!stopped) controller.enqueue(enc.encode(s));
			};
			const startedAt = Date.now();
			let i = 0;
			const playIntro = () => {
				send(intro.clear + intro.frames[i] + '\n');
				i++;
				timer = setTimeout(i < intro.frames.length ? playIntro : showDoor, intro.delayMs);
			};
			let phase = 0;
			const showDoor = () => {
				send('\x1b[2J\x1b[H' + renderHome(ctx, phase));
				timer = setTimeout(glow, TICK_MS);
			};
			const glow = () => {
				if (Date.now() - startedAt > MAX_MS) {
					stopped = true;
					controller.close();
					return;
				}
				phase += PHASE_STEP;
				// Up to the top of the door, redraw it, then back under the links.
				send(`\x1b[${DOOR_HEIGHT + below}A\r` + renderDoor(ctx, phase).join('\n') + `\n\x1b[${below}B`);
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
