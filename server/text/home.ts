// Home screen (/): a short intro, then the door with two links under it whose
// light shifts for a few seconds; the whole stream ends in about 8 s, well
// within `curl --max-time 10`. With ?no_colors it is printed once, plain.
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

const INTRO_MS = 4800; // the intro, faster than on /intro
const TICK_MS = 250; // door light refresh
const GLOW_TICKS = 14; // 3.5 s of moving light, then the response ends
const PHASE_STEP = 0.08; // how far the noise drifts per tick

/** The full home stream: intro, then the door whose light moves for a few seconds. */
export function homeStream(ctx: Ctx): ReadableStream<Uint8Array> {
	const enc = new TextEncoder();
	const intro = renderIntro(ctx, { invite: false, durationMs: INTRO_MS });
	// curl only flushes its output at newlines, so every chunk must end with
	// one. Between redraws the cursor therefore waits at the start of the line
	// just under the links: Ctrl-C and the prompt land there, below the URLs.
	const linkCount = links(ctx).length;
	const up = DOOR_HEIGHT + 1 + linkCount; // from under the links to the top of the door
	let timer: ReturnType<typeof setTimeout> | undefined;
	let stopped = false;

	return new ReadableStream({
		start(controller) {
			const send = (s: string) => {
				if (!stopped) controller.enqueue(enc.encode(s));
			};
			let i = 0;
			const playIntro = () => {
				send(intro.clear + intro.frames[i] + '\n');
				i++;
				timer = setTimeout(i < intro.frames.length ? playIntro : showDoor, intro.delayMs);
			};
			let phase = 0;
			let ticks = 0;
			const showDoor = () => {
				send('\x1b[2J\x1b[H' + renderHome(ctx, phase));
				timer = setTimeout(glow, TICK_MS);
			};
			const glow = () => {
				if (ticks++ >= GLOW_TICKS) {
					stopped = true;
					controller.close();
					return;
				}
				phase += PHASE_STEP;
				// Up to the top of the door, redraw it, step over the blank line and
				// the links, and end with the newline that makes curl flush.
				send(`\x1b[${up}A\r` + renderDoor(ctx, phase).join('\n') + `\x1b[${linkCount + 1}B\n`);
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
