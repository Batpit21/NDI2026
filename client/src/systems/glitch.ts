// Glitches as the countdown runs low (SPEC 6): short colour distortions of the
// canvas and camera shakes, more often under 60 s and 20 s. The schedule
// depends only on the time played, so it is reproducible (rule 4). With
// prefers-reduced-motion there is no flash and no shake: the HUD shows the
// same information as fixed text instead.
import type * as ex from 'excalibur';

export const reducedMotion = (): boolean =>
	typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Milliseconds between two glitches for this many seconds left (0 = none). */
function periodFor(secondsLeft: number): number {
	if (secondsLeft <= 20) return 1500;
	if (secondsLeft <= 60) return 4000;
	return 0;
}

export class Glitch {
	private lastPulse = -1;
	private clearTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(
		private canvas: HTMLCanvasElement,
		private camera: () => ex.Camera
	) {}

	/** Called every frame with the run's time played and seconds left. */
	update(elapsedMs: number, secondsLeft: number): void {
		const period = periodFor(secondsLeft);
		if (!period) return;
		const pulse = Math.floor(elapsedMs / period);
		if (pulse === this.lastPulse) return;
		this.lastPulse = pulse;
		this.pulse(secondsLeft <= 20 ? 2 : 1);
	}

	/** One glitch; strength 1 (light) to 3 (the end of the countdown). */
	pulse(strength: 1 | 2 | 3): void {
		if (reducedMotion()) return;
		const hue = 60 * strength;
		this.canvas.style.filter = `hue-rotate(${hue}deg) contrast(${1 + 0.3 * strength}) saturate(${1 + 0.5 * strength})`;
		this.camera().shake(2 * strength, 2 * strength, 120 * strength);
		clearTimeout(this.clearTimer);
		this.clearTimer = setTimeout(() => (this.canvas.style.filter = ''), 90 * strength + 60);
	}
}
